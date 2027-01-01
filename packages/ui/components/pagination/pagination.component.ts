import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    afterRenderEffect,
    viewChild,
    ElementRef,
    inject,
    computed,
    linkedSignal,
    input,
    model,
    signal,
    type OnInit,
} from '@angular/core';

import { UI_LAYOUT, uiContentWidth } from '../../core/behavior/layout';
import { cn } from '../../utils/cn';
import type { UiPaginationGeneratedItem } from './pagination.types';
import { buildPaginationItems, clamp, normalizePositiveInteger } from './pagination.utils';

/**
 * Root pagination component.
 *
 * Use `defaultPage` for local state or `[(page)]` for two-way binding. The component generates
 * page items automatically according to `siblingCount` and `showEdges`. The navigation
 * region provides a named container so arrows also fit inside a narrow desktop column.
 */
@Component({
    selector: 'ui-pagination',
    template: `
        <nav [attr.aria-label]="localizedAriaLabel()" [class]="navClass()">
            @if (append()) {
                <button
                    #more
                    type="button"
                    class="min-h-11 rounded-md border px-3"
                    (click)="goToNext()"
                    [disabled]="busy() || !canGoNext()"
                >
                    {{ localizedMoreLabel() }}
                </button>
            } @else {
                <ng-content />
            }
        </nav>
    `,
    styles: [
        `
            :host {
                display: block;
                width: 100%;
            }
        `,
    ],
    exportAs: 'uiPagination',
    host: {
        'data-slot': 'pagination',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPaginationComponent implements OnInit {
    /**
     * Accessible name for the pagination navigation region.
     */
    readonly ariaLabel = input<string>($localize`:@@ui.pagination.label:Постраничная навигация`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.pagination.label', 'Pagination');

    /**
     * Number of items per page.
     */
    readonly itemsPerPage = input<number>(10);

    /**
     * Total number of items.
     */
    readonly total = input<number>(0);

    /**
     * Starting page when no external `page` is set.
     */
    readonly defaultPage = input<number>(1);

    /**
     * Current page with two-way binding support. A `null` value uses `defaultPage` for the initial
     * page.
     */
    readonly page = model<number | null>(null);

    /**
     * Number of pages to show on either side of the current page.
     */
    readonly siblingCount = input<number>(2);

    /**
     * Whether to display the first and last pages with ellipses for gaps.
     */
    readonly showEdges = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Disables navigation across all pagination controls.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Applications that append pages can opt into a button or one intersection request
     * per visible entry. Replacing rows remains the default for ordinary pagination.
     */
    readonly compactMode = input<'pages' | 'more' | 'infinite'>('pages');
    /** Disable requests while a page is pending. */
    readonly busy = input(false, { transform: booleanAttribute });
    /** Name of the visible fallback action, including in infinite mode. */
    readonly moreLabel = input('Show more');
    protected readonly localizedMoreLabel = uiLabel(
        this.moreLabel, 'ui.pagination.moreLabel', 'Show more', 'Показать ещё',
    );
    private readonly layout = inject(UI_LAYOUT);
    private readonly width = uiContentWidth(() => this.compactMode() !== 'pages');
    private readonly more = viewChild<ElementRef<HTMLButtonElement>>('more');
    /** Indicates that the owner should retain previous pages when handling pageChange. */
    readonly append = computed(
        () =>
            this.compactMode() !== 'pages' &&
            (this.width() ?? Infinity) < (this.layout.mobile ?? 640),
    );

    /**
     * Request only on a new intersection. A slow request or a short list cannot cause
     * an unbounded automatic fetch loop. The native button is always available.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            const button = this.more()?.nativeElement;
            const Observer = button?.ownerDocument.defaultView?.IntersectionObserver;
            if (this.compactMode() !== 'infinite' || !button || !Observer) return;
            const observer = new Observer((entries) => {
                if (
                    button.isConnected &&
                    entries.some((entry) => entry.isIntersecting) &&
                    !this.busy() &&
                    this.canGoNext()
                )
                    this.goToNext();
            });
            observer.observe(button);
            cleanup(() => observer.disconnect());
        });
    }
    private readonly internalPage = signal(1);

    /**
     * Additional classes for the navigation region.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Scope label visibility to this navigation region, even inside another container.
     */
    protected readonly navClass = computed<string>(() => {
        return cn('@container/ui-pagination mx-auto flex w-full justify-center', this.className());
    });

    /**
     * Normalized page count.
     */
    private readonly pageCountSignal = computed<number>(() => {
        const itemsPerPage = normalizePositiveInteger(this.itemsPerPage(), 10);
        const total = Number.isFinite(this.total()) ? Math.max(0, Math.floor(this.total())) : 0;

        return Math.max(1, Math.ceil(total / itemsPerPage));
    });

    /**
     * Normalized current page.
     */
    private readonly currentPageSignal = linkedSignal<
        { page: number | null; count: number; initial: number },
        number
    >({
        source: () => ({
            page: this.page(),
            count: this.pageCountSignal(),
            initial: this.internalPage(),
        }),
        computation: (source, previous) => {
            const requestedPage =
                previous &&
                previous.source.page === source.page &&
                previous.source.initial === source.initial
                    ? previous.value
                    : (source.page ?? source.initial);
            return clamp(normalizePositiveInteger(requestedPage, 1), 1, source.count);
        },
    });

    /**
     * Generated page numbers and gap markers to display.
     */
    private readonly itemsSignal = computed<UiPaginationGeneratedItem[]>(() => {
        return buildPaginationItems(
            this.currentPageSignal(),
            this.pageCountSignal(),
            Number.isFinite(this.siblingCount()) ? Math.max(0, Math.floor(this.siblingCount())) : 2,
            this.showEdges(),
        );
    });

    /**
     * Applies the initial page after input binding. Later changes to `defaultPage` leave the
     * user's selection intact.
     */
    ngOnInit(): void {
        this.internalPage.set(normalizePositiveInteger(this.defaultPage(), 1));
    }

    /**
     * Returns the current page.
     */
    public currentPage(): number {
        return this.currentPageSignal();
    }

    /**
     * Returns the number of pages.
     */
    public pageCount(): number {
        return this.pageCountSignal();
    }

    /**
     * Returns the generated page items.
     */
    public items(): UiPaginationGeneratedItem[] {
        return this.itemsSignal();
    }

    /**
     * Whether a previous page is available.
     */
    public canGoPrevious(): boolean {
        return !this.disabled() && this.currentPage() > 1;
    }

    /**
     * Whether a next page is available.
     */
    public canGoNext(): boolean {
        return !this.disabled() && this.currentPage() < this.pageCount();
    }

    /**
     * Sets the current page.
     *
     * @param nextPage Page to display.
     */
    public setPage(nextPage: number): void {
        if (this.disabled()) {
            return;
        }

        const normalizedPage = clamp(
            normalizePositiveInteger(nextPage, this.currentPage()),
            1,
            this.pageCount(),
        );

        if (normalizedPage === this.currentPage()) {
            return;
        }
        this.currentPageSignal.set(normalizedPage);
        this.page.set(normalizedPage);
    }

    /**
     * Goes to the first page.
     */
    public goToFirst(): void {
        this.setPage(1);
    }

    /**
     * Goes to the last page.
     */
    public goToLast(): void {
        this.setPage(this.pageCount());
    }

    /**
     * Goes to the previous page.
     */
    public goToPrevious(): void {
        if (!this.canGoPrevious()) {
            return;
        }

        this.setPage(this.currentPage() - 1);
    }

    /**
     * Goes to the next page.
     */
    public goToNext(): void {
        if (!this.canGoNext()) {
            return;
        }

        this.setPage(this.currentPage() + 1);
    }
}
