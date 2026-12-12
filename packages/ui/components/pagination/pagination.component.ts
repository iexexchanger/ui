import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    linkedSignal,
    input,
    model,
    signal,
    type OnInit,
} from '@angular/core';

import { cn } from '../../utils';
import type { UiPaginationGeneratedItem } from './pagination.types';
import { buildPaginationItems, clamp, normalizePositiveInteger } from './pagination.utils';

/**
 * Root pagination component.
 *
 * Use `defaultPage` for local state or `[(page)]` for two-way binding. The component generates
 * page items automatically according to `siblingCount` and `showEdges`.
 */
@Component({
    selector: 'ui-pagination',
    template: `
        <nav [attr.aria-label]="ariaLabel()" [class]="navClass()">
            <ng-content />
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
     * Initial page captured after input binding.
     */
    private readonly internalPage = signal(1);

    /**
     * Additional classes for the navigation region.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved classes for the native `nav` element.
     */
    protected readonly navClass = computed<string>(() => {
        return cn('mx-auto flex w-full justify-center', this.className());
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
        source: () => ({ page: this.page(), count: this.pageCountSignal(), initial: this.internalPage() }),
        computation: (source, previous) => {
            const requestedPage =
                previous && previous.source.page === source.page && previous.source.initial === source.initial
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
