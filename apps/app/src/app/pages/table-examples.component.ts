import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { ArrowDown, ArrowUp, ArrowUpDown } from '@lucide/icons';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiSwitchComponent } from '@ui/components/switch';
import { TableActionsComponent } from './table-actions.component';
import { TablePreviewComponent } from '../demo/previews/table-preview.component';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiTableDirective,
    UiTableHeaderDirective,
    UiTableBodyDirective,
    UiTableFooterDirective,
    UiTableRowDirective,
    UiTableHeadDirective,
    UiTableCellDirective,
    UiTableCaptionDirective,
    UiTableContainerComponent,
} from '@ui/components/table';
import type { UiTableDensity } from '@ui/components/table';

/**
 * Local sample record independent of the table primitive.
 */
interface DemoInvoice {
    readonly id: string;
    readonly method: string;
    readonly amount: number;
}

/**
 * Displays a native table with adjustable density and row selection. Sorting and totals for
 * selected invoices derive from the original records. Stable IDs preserve selection across
 * reordering and density changes.
 */
@Component({
    selector: 'iex-table-examples',
    imports: [
        UiIconComponent,
        UiCheckboxComponent,
        UiSwitchComponent,
        UiButtonComponent,
        TablePreviewComponent,
        TableActionsComponent,
        UiTableDirective,
        UiTableHeaderDirective,
        UiTableBodyDirective,
        UiTableFooterDirective,
        UiTableRowDirective,
        UiTableHeadDirective,
        UiTableCellDirective,
        UiTableCaptionDirective,
        UiTableContainerComponent,
    ],
    template: `
        <div class="grid min-w-0 gap-12">
            <section class="min-w-0 space-y-4">
                <h3 class="text-xl font-semibold tracking-tight">Row actions</h3>
                <iex-table-actions />
            </section>
            <section class="min-w-0 space-y-4">
                <h3 id="table-demo-heading" class="text-xl font-semibold tracking-tight">
                    Sticky header and row selection
                </h3>

                <div class="flex flex-wrap items-center justify-between gap-4">
                    <div
                        class="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-xl border p-1"
                        role="group"
                        aria-label="Table density"
                    >
                        @for (option of densities; track option) {
                            <button
                                uiButton
                                type="button"
                                variant="ghost"
                                class="flex-1 px-2 text-xs capitalize text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
                                size="sm"
                                [attr.aria-pressed]="density() === option"
                                (click)="density.set(option)"
                            >
                                {{ option }}
                            </button>
                        }
                    </div>
                    <label class="inline-flex items-center gap-3 px-1 py-1 text-sm">
                        <ui-switch [(checked)]="sticky" size="sm" aria-label="Sticky header" />
                        Sticky header
                    </label>
                </div>
                <ui-table-container
                    aria-labelledby="table-demo-heading"
                    class="rounded-xl border"
                    [style.max-height.rem]="viewportHeight[density()]"
                >
                    <table
                        uiTable
                        [density]="density()"
                        [stickyHeader]="sticky()"
                        class="min-w-[24rem] whitespace-nowrap"
                    >
                        <caption uiTableCaption class="sr-only p-0">
                            October invoices in USD
                        </caption>
                        <thead uiTableHeader>
                            <tr uiTableRow>
                                <th uiTableHead scope="col" class="w-12">
                                    <ui-checkbox
                                        aria-label="Select all invoices"
                                        [checked]="selected().length === invoices.length"
                                        [indeterminate]="
                                            selected().length > 0 &&
                                            selected().length < invoices.length
                                        "
                                        (checkedChange)="selectAll($event)"
                                    />
                                </th>
                                <th uiTableHead scope="col">Invoice</th>
                                <th uiTableHead scope="col">Method</th>
                                <th
                                    uiTableHead
                                    scope="col"
                                    align="numeric"
                                    [attr.aria-sort]="sort()"
                                >
                                    <button
                                        uiButton
                                        variant="ghost"
                                        size="sm"
                                        type="button"
                                        class="-me-2"
                                        (click)="toggleSort()"
                                        aria-label="Sort invoices by amount"
                                    >
                                        Amount
                                        <ui-icon [icon]="sortArrow()" aria-hidden="true" />
                                    </button>
                                </th>
                            </tr>
                        </thead>
                        <tbody uiTableBody>
                            @for (invoice of sortedInvoices(); track invoice.id) {
                                <tr uiTableRow [selected]="selected().includes(invoice.id)">
                                    <td uiTableCell>
                                        <ui-checkbox
                                            [aria-label]="'Select invoice ' + invoice.id"
                                            [checked]="selected().includes(invoice.id)"
                                            (checkedChange)="selectInvoice(invoice.id, $event)"
                                        />
                                    </td>
                                    <th uiTableHead scope="row" class="whitespace-nowrap">
                                        {{ invoice.id }}
                                    </th>
                                    <td uiTableCell>{{ invoice.method }}</td>
                                    <td uiTableCell align="numeric">
                                        {{ currency.format(invoice.amount) }}
                                    </td>
                                </tr>
                            }
                        </tbody>
                        <tfoot uiTableFooter>
                            <tr uiTableRow>
                                <td uiTableCell colspan="3">Total</td>
                                <td uiTableCell align="numeric">{{ currency.format(total) }}</td>
                            </tr>
                        </tfoot>
                    </table>
                </ui-table-container>
                <div class="flex min-h-8 flex-wrap items-center justify-between gap-2 text-sm">
                    <p role="status" class="text-muted-foreground">
                        {{ selected().length }} of {{ invoices.length }} selected
                        <span class="ms-2 font-medium text-foreground tabular-nums">
                            {{ currency.format(selectedAmount()) }}
                        </span>
                    </p>
                    <button
                        type="button"
                        uiButton
                        variant="ghost"
                        size="sm"
                        [disabled]="selected().length === 0"
                        (click)="selectAll(false)"
                    >
                        Clear selection
                    </button>
                </div>
            </section>
            <section class="min-w-0 space-y-4">
                <h3 class="text-xl font-semibold tracking-tight">Right to left</h3>
                <iex-table-preview lang="ar" [arabic]="true" />
            </section>
            <section class="min-w-0 space-y-4">
                <h3 class="text-xl font-semibold tracking-tight">Wrapping long text</h3>
                <table uiTable class="table-fixed">
                    <caption uiTableCaption>
                        Long filenames wrap within the available space.
                    </caption>
                    <tbody uiTableBody>
                        <tr uiTableRow>
                            <th uiTableHead scope="row" class="w-20">File</th>
                            <td uiTableCell class="wrap-anywhere whitespace-normal">
                                october-invoices-archive-2026-0000123456789-final-revision-03.csv
                            </td>
                        </tr>
                    </tbody>
                </table>
            </section>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableExamplesComponent {
    /**
     * Scroll area height in rem for the header and four complete rows. Adjust padding across
     * all five rows when density changes so the container edge never cuts through the next
     * record's text.
     */
    protected readonly viewportHeight: Readonly<Record<UiTableDensity, number>> = {
        compact: 11.25,
        default: 12.5,
        comfortable: 15,
    };
    readonly density = signal<UiTableDensity>('default');
    readonly densities: readonly UiTableDensity[] = ['compact', 'default', 'comfortable'];
    readonly sticky = signal(true);
    readonly selected = signal<readonly string[]>(['INV-001']);
    readonly sort = signal<'ascending' | 'descending' | null>(null);
    protected readonly sortArrow = computed(() => {
        if (this.sort() === 'ascending') return ArrowUp;
        if (this.sort() === 'descending') return ArrowDown;
        return ArrowUpDown;
    });
    readonly invoices: readonly DemoInvoice[] = [
        { id: 'INV-001', method: 'Bank transfer', amount: 250 },
        { id: 'INV-002', method: 'Credit card', amount: 150 },
        { id: 'INV-003', method: 'PayPal', amount: 350 },
        { id: 'INV-004', method: 'Bank transfer', amount: 450 },
        { id: 'INV-005', method: 'Credit card', amount: 200 },
    ];
    protected readonly currency = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    });
    protected readonly selectedAmount = computed<number>(() => {
        const ids = this.selected();
        return this.invoices
            .filter((invoice) => ids.includes(invoice.id))
            .reduce((sum, invoice) => sum + invoice.amount, 0);
    });
    readonly total = this.invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
    readonly sortedInvoices = computed<readonly DemoInvoice[]>(() => {
        const sort = this.sort();
        if (sort === null) {
            return this.invoices;
        }
        const direction = sort === 'ascending' ? 1 : -1;
        return [...this.invoices].sort((left, right) => direction * (left.amount - right.amount));
    });

    /**
     * Reverses the local sort and updates aria-sort to match.
     */
    toggleSort(): void {
        this.sort.update((value) => (value === 'ascending' ? 'descending' : 'ascending'));
    }

    /**
     * Selects or clears every row regardless of sort direction.
     *
     * @param checked Whether to select all invoices or clear the selection.
     */
    protected selectAll(checked: boolean): void {
        this.selected.set(checked ? this.invoices.map((invoice) => invoice.id) : []);
    }

    /**
     * Updates one invoice's selection. Repeated events with the same state must leave its
     * number in the result at most once.
     *
     * @param id Invoice number in the sample data.
     * @param checked Confirmed checkbox state.
     */
    protected selectInvoice(id: string, checked: boolean): void {
        this.selected.update((ids) => {
            if (ids.includes(id) === checked) return ids;
            return checked ? [...ids, id] : ids.filter((value) => value !== id);
        });
    }
}
