import { preventUiDefault } from '../../utils/activation';
import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterRenderEffect,
    computed,
    inject,
    input,
    linkedSignal,
    model,
    output,
    signal,
} from '@angular/core';
import {
    UI_TYPEAHEAD_FACTORY,
    UiIdGenerator,
    isUiTypeaheadKey,
    type UiListDensity,
} from '../../utils';
import { revealListItem } from '../../utils/scroll-list-item';
import {
    buildTreeSnapshot,
    restoreTreeFocus,
    type TreeRow,
    type TreeSnapshot,
} from './tree.snapshot';
import type { UiTreeNode, UiTreeSelectionMode } from './tree.types';
import { treeClasses } from './tree.variants';

/**
 * Tree with independent expansion and selection, with focus on the root. Render only visible nodes
 * and expose each level, position, and group size explicitly. `aria-activedescendant` points to the
 * active row. Collapsed branches point toward the reading direction of the tree.
 */
@Component({
    selector: 'ui-tree',
    exportAs: 'uiTree',
    template: `
        @for (row of snapshot().rows; track row.node.id) {
            <div
                role="treeitem"
                data-slot="tree-item"
                class="flex min-h-(--ui-option-height) items-center rounded-md pe-2 outline-offset-[-2px]
                    aria-disabled:cursor-not-allowed aria-disabled:opacity-50
                    aria-selected:bg-accent aria-selected:text-accent-foreground
                    group-focus/tree:data-active:outline-2 group-focus/tree:data-active:outline-ring"
                [class.cursor-pointer]="!row.node.disabled"
                [class.hover:bg-muted]="!row.node.disabled"
                [style.padding-inline-start.rem]="(row.level - 1) * 1.25"
                [id]="row.domId"
                [attr.aria-level]="row.level"
                [attr.aria-posinset]="row.position"
                [attr.aria-setsize]="row.size"
                [attr.aria-expanded]="row.expanded"
                [attr.aria-selected]="
                    selectionMode() === 'none' ? null : selected().has(row.node.id)
                "
                [attr.aria-disabled]="row.node.disabled ? 'true' : null"
                [attr.data-active]="row === active() ? '' : null"
                (click)="onRowClick(row, $event)"
            >
                <span
                    class="grid size-7 shrink-0 place-items-center"
                    aria-hidden="true"
                    [attr.data-slot]="row.expanded !== null ? 'tree-toggle' : null"
                >
                    @if (row.expanded !== null) {
                        <svg
                            width="14"
                            height="14"
                            viewBox="0 0 16 16"
                            fill="none"
                            [class]="row.expanded ? 'rotate-90' : '[&:dir(rtl)]:rotate-180'"
                        >
                            <path
                                d="m6 3 5 5-5 5"
                                stroke="currentColor"
                                stroke-width="1.7"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            />
                        </svg>
                    }
                </span>
                <span class="min-w-0 break-words">{{ row.node.label }}</span>
            </div>
        } @empty {
            <span class="block p-2 text-muted-foreground">{{ localizedEmptyText() }}</span>
        }
    `,
    host: {
        role: 'tree',
        tabindex: '0',
        'data-slot': 'tree',
        '[class]': 'hostClass()',
        '[attr.aria-label]': 'localizedAriaLabel()',
        '[attr.aria-multiselectable]': 'selectionMode() === "multiple" ? "true" : null',
        '[attr.aria-activedescendant]': 'active()?.domId ?? null',
        '(keydown)': 'onKeydown($event)',
        '(focus)': 'focused.set(true)',
        '(blur)': 'focused.set(false); search.reset()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTreeComponent {
    /**
     * Hierarchy with stable unique IDs. Replacing the array refreshes the visible branches.
     */
    readonly nodes = input.required<readonly UiTreeNode[]>();

    /**
     * Accessible name describing the tree's contents.
     */
    readonly ariaLabel = input<string>($localize`:@@ui.tree.label:Дерево`, { alias: 'aria-label' });
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.tree.label', 'Tree');

    /**
     * Message shown when the root has no nodes.
     */
    readonly emptyText = input<string>($localize`:@@ui.tree.empty:Нет элементов`);
    protected readonly localizedEmptyText = uiLabel(this.emptyText, 'ui.tree.empty', 'No items');

    /**
     * Disables selection or allows one or multiple selected nodes.
     */
    readonly selectionMode = input<UiTreeSelectionMode>('single');

    /**
     * Preserves child expansion state when a parent collapses.
     */
    readonly expandedIds = model<readonly string[]>([]);

    /**
     * Stable selection keys independent of node visibility. Single selection emits an empty array
     * or one key.
     */
    readonly selectedIds = model<readonly string[]>([]);

    /**
     * Reports explicit activation by label click or Enter even with selection disabled.
     */
    readonly activated = output<UiTreeNode>();

    /**
     * Matches row height to the list selection controls.
     */
    readonly density = input<UiListDensity>('default');

    /**
     * Sets available height and additional root classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly prefix = inject(UiIdGenerator).getId('ui-tree-');
    protected readonly search = inject(UI_TYPEAHEAD_FACTORY)();
    protected readonly focused = signal(false);
    protected readonly hostClass = computed(() => treeClasses(this.density(), this.className()));
    /**
     * Temporarily switching to single selection displays only the first key. Preserve the caller's
     * array until the user acts.
     */
    protected readonly selected = computed(() => {
        const ids = this.selectedIds();
        return new Set(this.selectionMode() === 'single' ? ids.slice(0, 1) : ids);
    });
    protected readonly snapshot = computed(() =>
        buildTreeSnapshot(this.nodes(), this.expandedIds(), this.prefix),
    );
    protected readonly active = linkedSignal<TreeSnapshot, TreeRow | null>({
        source: this.snapshot,
        computation: (snapshot, previous) =>
            restoreTreeFocus(snapshot, previous?.value ?? null, this.selected()),
    });

    /**
     * Clears the search timer and reveals the active row on entry or navigation. Measure after
     * browser rendering and scroll only the tree, leaving the page stationary.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => this.search.reset());
        afterRenderEffect(() => {
            if (!this.focused() || !this.active()) {
                return;
            }
            const item = this.element.querySelector<HTMLElement>('[data-active]');
            if (item) {
                revealListItem(item, 'tree');
            }
        });
    }

    /**
     * Clicking the arrow toggles expansion only. Clicking the label activates the node while
     * keeping the tree as the sole keyboard focus target.
     *
     * @param row Visible row at event time.
     * @param event Original click with its path through nested SVG elements.
     */
    protected onRowClick(row: TreeRow, event: MouseEvent): void {
        if (row.node.disabled || event.defaultPrevented) {
            return;
        }
        this.element.focus({ preventScroll: true });
        this.active.set(row);
        this.search.reset();
        const toggle =
            event.target instanceof Element && event.target.closest('[data-slot=tree-toggle]');
        if (toggle) {
            this.toggleBranch(row);
        } else {
            this.choose(row);
            this.activated.emit(row.node);
        }
    }

    /**
     * Handles navigation, expansion, search, and selection while preserving system shortcuts, IME
     * composition, and canceled events. A queued navigation key may still expand a branch,
     * but only a live key can suppress the browser action.
     *
     * @param event Key event from the tree root.
     */
    protected onKeydown(event: KeyboardEvent): void {
        const current = this.active();
        if (
            !current ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.altKey ||
            event.target !== this.element
        ) {
            return;
        }
        if (event.ctrlKey || event.metaKey) {
            if (
                !event.shiftKey &&
                event.key.toLowerCase() === 'a' &&
                this.selectionMode() === 'multiple'
            ) {
                preventUiDefault(event);
                this.toggleAll();
            }
            return;
        }
        const { enabled, indices, labels } = this.snapshot();
        const index = indices.get(current.node.id) ?? 0;
        if (isUiTypeaheadKey(event) && (event.key !== ' ' || this.search.active())) {
            preventUiDefault(event);
            const next = enabled[this.search(event.key, labels, index)];
            if (next) {
                this.active.set(next);
            }
            return;
        }
        if (event.shiftKey) {
            return;
        }
        switch (event.key) {
            case 'ArrowDown':
                this.active.set(enabled[index + 1] ?? current);
                break;
            case 'ArrowUp':
                this.active.set(enabled[index - 1] ?? current);
                break;
            case 'Home':
                this.active.set(enabled[0] ?? current);
                break;
            case 'End':
                this.active.set(enabled.at(-1) ?? current);
                break;
            case 'ArrowLeft':
            case 'ArrowRight':
                this.moveAcross(current, event.key, enabled[index + 1]);
                break;
            case 'Enter':
                this.choose(current);
                this.activated.emit(current.node);
                break;
            case ' ':
                this.choose(current);
                break;
            default:
                return;
        }
        this.search.reset();
        preventUiDefault(event);
    }

    /**
     * The logical forward arrow expands a branch or moves to its first available child. The
     * backward arrow returns to an available ancestor.
     *
     * @param row Current row.
     * @param key Physical arrow key pressed.
     * @param next Next available row in traversal order.
     */
    private moveAcross(row: TreeRow, key: string, next: TreeRow | undefined): void {
        const view = this.element.ownerDocument.defaultView;
        const direction =
            view?.getComputedStyle(this.element).direction ||
            this.element.closest('[dir]')?.getAttribute('dir');
        const forward = key === (direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
        if (forward) {
            if (row.expanded === false) {
                this.toggleBranch(row);
            } else if (row.expanded && next && next.level > row.level) {
                this.active.set(next);
            }
        } else if (row.expanded) {
            this.toggleBranch(row);
        } else {
            let parent = row.parent;
            while (parent?.node.disabled) {
                parent = parent.parent;
            }
            if (parent) {
                this.active.set(parent);
            }
        }
    }

    /**
     * Toggles just this branch while retaining independent child expansion keys.
     *
     * @param row Branch whose expansion changes.
     */
    private toggleBranch(row: TreeRow): void {
        const id = row.node.id;
        this.expandedIds.update((ids) =>
            row.expanded ? ids.filter((value) => value !== id) : [...ids, id],
        );
    }

    /**
     * Changes selection without expanding or collapsing the node.
     *
     * @param row Available row to select.
     */
    private choose(row: TreeRow): void {
        const id = row.node.id;
        if (this.selectionMode() === 'single') {
            if (this.selectedIds().length !== 1 || !this.selected().has(id)) {
                this.selectedIds.set([id]);
            }
        } else if (this.selectionMode() === 'multiple') {
            this.selectedIds.update((ids) =>
                this.selected().has(id) ? ids.filter((value) => value !== id) : [...ids, id],
            );
        }
    }

    /**
     * Selects or clears all visible, enabled rows while preserving selections in collapsed
     * branches.
     */
    private toggleAll(): void {
        const next = new Set(this.selected());
        const { enabled } = this.snapshot();
        const all = enabled.every((row) => next.has(row.node.id));
        for (const row of enabled) {
            if (all) {
                next.delete(row.node.id);
            } else {
                next.add(row.node.id);
            }
        }
        this.selectedIds.set([...next]);
    }
}
