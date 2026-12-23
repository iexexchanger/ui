import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Injector,
    afterNextRender,
    afterRenderEffect,
    computed,
    inject,
    input,
    output,
    signal,
    untracked,
    viewChild,
    viewChildren,
} from '@angular/core';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuShortcutComponent,
    UiDropdownMenuTriggerDirective,
} from '../dropdown-menu';
import { overflowIds } from './toolbar-overflow.layout';
import type { UiToolbarAction } from './toolbar-overflow.types';

/**
 * Presents native buttons and moves lower-priority commands into one accessible menu when
 * available width shrinks. The row wraps during SSR. Inert measurement labels retain their
 * intrinsic width even when the corresponding command has moved into the menu.
 */
@Component({
    selector: 'ui-toolbar-overflow',
    imports: [
        UiDropdownMenuComponent,
        UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuShortcutComponent,
        UiDropdownMenuTriggerDirective,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { 'data-slot': 'toolbar-overflow' },
    template: `
        <div class="row" #row>
            <div class="measurements" aria-hidden="true" inert>
                @for (action of actions(); track action.id) {
                    <span class="action" #measure>{{ action.label }}</span>
                }
                <span class="action" #measureMore>{{ moreLabel() }}</span>
                <span class="gap" #measureGap></span>
            </div>
            @for (action of visible(); track action.id) {
                <button
                    type="button"
                    class="action"
                    [attr.data-action-id]="action.id"
                    [disabled]="action.disabled ?? false"
                    (click)="invoke(action, $event)"
                >
                    {{ action.label }}
                </button>
            }
            @if (hidden().length) {
                <ui-dropdown-menu [modal]="false">
                    <button type="button" class="action more" uiDropdownMenuTrigger>
                        {{ moreLabel() }}
                    </button>
                    <ui-dropdown-menu-content align="end">
                        @for (action of hidden(); track action.id) {
                            <ui-dropdown-menu-item
                                [attr.data-toolbar-item]="action.id"
                                [disabled]="action.disabled ?? false"
                                [textValue]="action.label"
                                (selected)="invoke(action)"
                            >
                                {{ action.label }}
                                @if (action.shortcut) {
                                    <ui-dropdown-menu-shortcut>
                                        {{ action.shortcut }}
                                    </ui-dropdown-menu-shortcut>
                                }
                            </ui-dropdown-menu-item>
                        }
                    </ui-dropdown-menu-content>
                </ui-dropdown-menu>
            }
        </div>
    `,
    styles: `
        :host {
            display: block;
            flex: 1 1 auto;
            min-width: 0;
            max-width: 100%;
        }
        .row {
            position: relative;
            display: flex;
            flex-wrap: wrap;
            justify-content: end;
            gap: var(--ui-toolbar-action-gap, 0.5rem);
        }
        .measurements {
            position: absolute;
            contain: strict;
            visibility: hidden;
            pointer-events: none;
            inset: 0;
        }
        .gap {
            display: block;
            width: var(--ui-toolbar-action-gap, 0.5rem);
        }
        .action {
            display: inline-block;
            box-sizing: border-box;
            flex: none;
            width: max-content;
            min-height: max(24px, var(--control-height, 2rem), var(--ui-hit-area, 0px));
            border: 1px solid var(--toolbar-border, var(--border));
            border-radius: var(--radius, 0.5rem);
            background: var(--toolbar, var(--background));
            color: var(--toolbar-foreground, var(--foreground));
            font: inherit;
            font-size: 0.875rem;
            font-weight: 500;
            padding: 0.25rem 0.75rem;
            white-space: nowrap;
        }
        .more {
            max-width: 100%;
            white-space: normal;
            overflow-wrap: anywhere;
        }
        button:enabled:hover {
            background: var(--toolbar-accent, var(--accent));
            color: var(--toolbar-accent-foreground, var(--accent-foreground));
        }
        button:focus-visible {
            outline: 2px solid var(--toolbar-ring, var(--ring));
            outline-offset: 2px;
        }
        button:disabled {
            opacity: 0.5;
        }
    `,
})
export class UiToolbarOverflowComponent {
    /**
     * Commands in reading order. Use unique, stable IDs. Unspecified priorities default to zero.
     */
    readonly actions = input.required<readonly UiToolbarAction[]>();
    /**
     * Visible, localized name for the overflow menu button.
     */
    readonly moreLabel = input.required<string>();
    /**
     * Emits a stable ID once per enabled row button or menu item activation.
     */
    readonly invoked = output<string>();

    private readonly injector = inject(Injector);
    private readonly row = viewChild.required<ElementRef<HTMLElement>>('row');
    private readonly measurements = viewChildren<ElementRef<HTMLElement>>('measure');
    private readonly triggerLabel = viewChild.required<ElementRef<HTMLElement>>('measureMore');
    private readonly gap = viewChild.required<ElementRef<HTMLElement>>('measureGap');
    private readonly menu = viewChild(UiDropdownMenuComponent);
    private readonly overflow = signal<ReadonlySet<string>>(new Set());
    protected readonly visible = computed(() =>
        this.actions().filter((action) => !this.overflow().has(action.id)),
    );
    protected readonly hidden = computed(() =>
        this.actions().filter((action) => this.overflow().has(action.id)),
    );

    /**
     * Remeasures after fonts or container geometry change. Batch observer deliveries per frame
     * and cancel pending work when the action list changes or the row is destroyed.
     */
    constructor() {
        afterRenderEffect({
            read: (cleanup) => {
                const row = this.row().nativeElement;
                const view = row.ownerDocument.defaultView;
                if (!view) return;
                const labels = this.measurements().map((entry) => entry.nativeElement);
                const more = this.triggerLabel().nativeElement;
                const spacing = this.gap().nativeElement;
                const actions = this.actions();
                this.moreLabel();
                let frame: number | null = null;
                /**
                 * Measure the row, labels and gap in the same fractional pixels. A probe resolves
                 * percentages and calc() against the row, including when only the gap changes.
                 */
                const measure = (): void => {
                    frame = null;
                    const widths = labels.map((label) => label.getBoundingClientRect().width);
                    const next = overflowIds(
                        actions,
                        widths,
                        row.getBoundingClientRect().width,
                        more.getBoundingClientRect().width,
                        spacing.getBoundingClientRect().width,
                    );
                    untracked(() => this.applyLayout(row, next));
                };
                /**
                 * Coalesces notifications from the row and all intrinsic text labels.
                 */
                const schedule = (): void => {
                    if (frame === null) frame = view.requestAnimationFrame(measure);
                };
                const observer = view.ResizeObserver ? new view.ResizeObserver(schedule) : null;
                for (const element of [row, more, spacing, ...labels]) observer?.observe(element);
                if (!observer) view.addEventListener('resize', schedule);
                measure();
                cleanup(() => {
                    observer?.disconnect();
                    if (!observer) view.removeEventListener('resize', schedule);
                    if (frame !== null) view.cancelAnimationFrame(frame);
                });
            },
        });
    }

    /**
     * Suppresses canceled native clicks and ignores commands disabled since the menu opened.
     */
    protected invoke(action: UiToolbarAction, event?: MouseEvent): void {
        if (!event?.defaultPrevented && !action.disabled) this.invoked.emit(action.id);
    }

    /**
     * Returns focus to a live target only if the old command changed presentation. An open
     * menu is dismissed before removing a focused item. External focus always wins.
     */
    private applyLayout(row: HTMLElement, next: ReadonlySet<string>): void {
        const previous = this.overflow();
        if (previous.size === next.size && [...next].every((id) => previous.has(id))) return;
        const owner = row.ownerDocument;
        const active = owner.activeElement;
        const menu = this.menu();
        const inMenu = menu && owner.getElementById(menu.getContentId())?.contains(active);
        const inRow = active && row.contains(active);
        const id = inMenu
            ? active?.closest('[data-toolbar-item]')?.getAttribute('data-toolbar-item')
            : active?.getAttribute('data-action-id');
        const leavesRow = id != null ? next.has(id) : !next.size;
        const needsFocus = inMenu || (inRow && leavesRow);
        menu?.closeMenu({ restoreFocus: false });
        this.overflow.set(next);
        if (!needsFocus) return;
        afterNextRender(
            () => {
                if (owner.activeElement !== owner.body && owner.activeElement !== active) return;
                const buttons = [...row.querySelectorAll<HTMLButtonElement>('button:enabled')];
                const target =
                    buttons.find((button) => button.getAttribute('data-action-id') === id) ??
                    buttons.find((button) => button.hasAttribute('uiDropdownMenuTrigger')) ??
                    buttons.at(-1);
                target?.focus({ preventScroll: true });
            },
            { injector: this.injector },
        );
    }
}
