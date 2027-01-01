import { uiLabel } from '../../utils/locale';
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
    model,
    output,
    viewChild,
    viewChildren,
} from '@angular/core';
import { cn } from '../../utils/cn';
import type { UiBreadcrumbItem, UiBreadcrumbSelection } from './breadcrumb.types';

/**
 * Shows the path from the root to the current page. Native links retain their context menus and
 * keyboard shortcuts. Only the last entry marks the current page, and it stays out of the tab
 * order. The browser mirrors the text separator in RTL, so rotating it again would
 * point it back toward the root.
 */
@Component({
    selector: 'ui-breadcrumb',
    template: `
        @if (items().length) {
            <nav [attr.aria-label]="localizedAriaLabel()" [class]="navClass()">
                <ol class="flex min-w-0 flex-wrap items-center gap-1.5" data-slot="breadcrumb-list">
                    @for (entry of visiblePath(); track entry.index; let first = $first, last = $last) {
                        <li class="flex min-w-0 max-w-full items-center gap-1.5" data-slot="breadcrumb-item">
                            @if (!first) {
                                <span
                                    aria-hidden="true"
                                    data-slot="breadcrumb-separator"
                                    class="inline-block shrink-0"
                                >›</span>
                            }
                            @if (!entry.item) {
                                <button
                                    type="button"
                                    #ellipsis
                                    data-slot="breadcrumb-ellipsis"
                                    class="inline-flex size-7 items-center justify-center rounded-md hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                                    [attr.aria-label]="localizedExpandLabel()"
                                    (click)="expand()"
                                >…</button>
                            } @else if (last) {
                                <span aria-current="page" class="min-w-0 wrap-anywhere text-foreground">
                                    {{ entry.item.label }}
                                </span>
                            } @else if (entry.item.href !== undefined) {
                                <a
                                    #action
                                    (focus)="focusedIndex = entry.index"
                                    (blur)="onActionBlur($event, entry.index)"
                                    [href]="entry.item.href"
                                    [class]="actionClass"
                                    (click)="selected.emit({ item: entry.item, index: entry.index, event: $event })"
                                >{{ entry.item.label }}</a>
                            } @else {
                                <button
                                    #action
                                    (focus)="focusedIndex = entry.index"
                                    (blur)="onActionBlur($event, entry.index)"
                                    type="button"
                                    [class]="actionClass"
                                    (click)="selected.emit({ item: entry.item, index: entry.index, event: $event })"
                                >{{ entry.item.label }}</button>
                            }
                        </li>
                    }
                </ol>
            </nav>
        }
    `,
    host: { 'data-slot': 'breadcrumb', class: 'block min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiBreadcrumbComponent {
    private readonly injector = inject(Injector);
    private readonly actions = viewChildren<ElementRef<HTMLElement>>('action');
    private readonly ellipsis = viewChild<ElementRef<HTMLButtonElement>>('ellipsis');
    protected focusedIndex: number | null = null;

    /**
     * When intermediate levels collapse, focuses the new expand button only if the removed link
     * had focus.
     */
    constructor() {
        afterRenderEffect(() => {
            const path = this.visiblePath();
            const index = this.focusedIndex;
            if (index === null || path.some((entry) => entry.index === index && entry.item)) return;

            this.focusedIndex = null;
            const button = this.ellipsis()?.nativeElement;
            if (button && button.ownerDocument.activeElement === button.ownerDocument.body) {
                button.focus({ preventScroll: true });
            }
        });
    }

    /**
     * Distinguishes deliberate navigation from focus loss during removal. Some browsers fire
     * `blur` before detaching the link.
     */
    protected onActionBlur(event: FocusEvent, index: number): void {
        if (event.relatedTarget || this.visiblePath().some((entry) => entry.index === index)) {
            this.focusedIndex = null;
        }
    }

    /**
     * Full path. An empty array removes the unused landmark from the accessibility tree.
     */
    readonly items = input.required<readonly UiBreadcrumbItem[]>();
    readonly ariaLabel = input($localize`:@@ui.breadcrumb.label:Путь к странице`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.breadcrumb.label', 'Breadcrumb');
    readonly expandLabel = input($localize`:@@ui.breadcrumb.expand:Показать скрытые уровни`);
    protected readonly localizedExpandLabel = uiLabel(this.expandLabel, 'ui.breadcrumb.expand', 'Show hidden levels');

    /**
     * Limits the trail to at least three slots, including the root, expand button, and current
     * page. Without a limit, the trail wraps to the container width.
     */
    readonly maxItems = input<number | null>(null);
    readonly expanded = model(false);
    readonly selected = output<UiBreadcrumbSelection>();
    readonly className = input('', { alias: 'class' });

    protected readonly actionClass =
        'min-w-0 rounded-sm text-start wrap-anywhere pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring';
    protected readonly navClass = computed(() => cn('text-sm text-muted-foreground', this.className()));

    /**
     * Returns the visible levels and one button for the omitted range. Its negative index cannot
     * conflict with the original item indices.
     */
    protected readonly visiblePath = computed(() => {
        const items = this.items();
        const limit = this.maxItems();
        const max = limit === null || !Number.isFinite(limit) ? items.length : Math.max(3, Math.floor(limit));
        const hidden = !this.expanded() && items.length > max ? items.length - max + 1 : 0;
        const path: { index: number; item: UiBreadcrumbItem | null }[] = [];
        for (let index = 0; index < items.length; index++) {
            if (index === 1 && hidden) {
                path.push({ index: -1, item: null });
                index += hidden - 1;
            } else {
                path.push({ index, item: items[index] });
            }
        }
        return path;
    });

    /**
     * Moves focus to the first newly visible action after the expand button disappears. The
     * current injector scopes the render callback to this instance.
     */
    protected expand(): void {
        const source = this.ellipsis()?.nativeElement;
        const path = this.items();
        this.expanded.set(true);
        afterNextRender(() => {
            if (!source || !this.expanded() || path !== this.items()) return;
            const owner = source.ownerDocument;
            if (owner.activeElement === source || owner.activeElement === owner.body) {
                this.actions()[1]?.nativeElement.focus();
            }
        }, { injector: this.injector });
    }
}
