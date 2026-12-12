import { ChangeDetectionStrategy, Component, afterNextRender, signal } from '@angular/core';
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
 * Exercises native table semantics, scrolling, and hydration. Consumer actions change only the
 * public API.
 */
@Component({
    selector: 'verification-table',
    imports: [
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
        <main id="table-fixture" [attr.data-hydrated]="hydrated() ? 'ready' : 'pending'">
            <h1>Native Table contract</h1>
            <div class="flex flex-wrap gap-2">
                <button type="button" (click)="density.set('compact')">Compact density</button>
                <button type="button" (click)="density.set('default')">Default density</button>
                <button type="button" (click)="density.set('comfortable')">
                    Comfortable density
                </button>
                <button type="button" (click)="dark.update(toggle)">Toggle table theme</button>
                <button type="button" (click)="rtl.update(toggle)">Toggle table RTL</button>
                <button type="button" (click)="selected.update(toggle)">Toggle selected row</button>
            </div>
            <section
                class="my-4 bg-background p-4 text-foreground"
                [class.dark]="dark()"
                [attr.dir]="rtl() ? 'rtl' : 'ltr'"
            >
                <h2 id="table-fixture-heading">Invoice list</h2>
                <button id="table-before" type="button">Before table</button>
                <ui-table-container
                    id="table-scroll"
                    aria-labelledby="table-fixture-heading"
                    class="max-h-60 max-w-full rounded-lg border"
                    style="width: 360px"
                >
                    <table uiTable [density]="density()" stickyHeader class="min-w-[640px]">
                        <caption uiTableCaption>Open invoices</caption>
                        <thead uiTableHeader>
                            <tr uiTableRow>
                                <th uiTableHead scope="col">Invoice</th>
                                <th uiTableHead scope="col" [attr.aria-sort]="sort()">
                                    <button
                                        id="table-sort"
                                        type="button"
                                        tabindex="0"
                                        (click)="
                                            sort.set(
                                                sort() === 'ascending' ? 'descending' : 'ascending'
                                            )
                                        "
                                    >
                                        Payment
                                    </button>
                                </th>
                                <th uiTableHead scope="col" align="numeric">Amount</th>
                            </tr>
                        </thead>
                        <tbody uiTableBody>
                            @for (row of rows; track row) {
                                <tr uiTableRow [selected]="selected() && row === 1">
                                    <th uiTableHead scope="row">INV-{{ row }}</th>
                                    <td uiTableCell class="whitespace-nowrap">
                                        Bank transfer — international account
                                    </td>
                                    <td uiTableCell align="numeric">1,250.00</td>
                                </tr>
                            }
                        </tbody>
                        <tfoot uiTableFooter>
                            <tr uiTableRow>
                                <td uiTableCell colspan="2">Total</td>
                                <td uiTableCell align="numeric">15,000.00</td>
                            </tr>
                        </tfoot>
                    </table>
                </ui-table-container>
                <button id="table-after" type="button">After table</button>
                <ui-table-container id="table-fit" aria-label="Short table">
                    <table uiTable>
                        <caption uiTableCaption>Short data</caption>
                        <tbody uiTableBody>
                            <tr uiTableRow><td uiTableCell>Fits</td></tr>
                        </tbody>
                    </table>
                </ui-table-container>
                <ui-table-container id="table-unnamed" class="max-w-full" style="width: 300px">
                    <table uiTable class="min-w-[640px]">
                        <tbody uiTableBody>
                            <tr uiTableRow><td uiTableCell>Unnamed scroll area</td></tr>
                        </tbody>
                    </table>
                </ui-table-container>
                <ui-table-container
                    id="table-vertical"
                    aria-label="Vertical table"
                    class="max-h-40 max-w-full border"
                    style="width: 300px"
                >
                    <table uiTable stickyHeader>
                        <caption uiTableCaption>Vertical rows</caption>
                        <thead uiTableHeader>
                            <tr uiTableRow><th uiTableHead scope="col">Item</th></tr>
                        </thead>
                        <tbody uiTableBody>
                            @for (row of rows; track row) {
                                <tr uiTableRow>
                                    <td uiTableCell>Row {{ row }}</td>
                                </tr>
                            }
                        </tbody>
                    </table>
                </ui-table-container>
                <ui-table-container
                    id="table-horizontal"
                    aria-label="Horizontal table"
                    class="max-w-full border"
                    style="width: 300px"
                >
                    <table uiTable class="min-w-[640px]">
                        <caption uiTableCaption>Horizontal row</caption>
                        <tbody uiTableBody>
                            <tr uiTableRow><td uiTableCell>Wide row</td></tr>
                        </tbody>
                    </table>
                </ui-table-container>
                <table uiTable id="table-wrapped" class="table-fixed">
                    <caption uiTableCaption>Wrapping content</caption>
                    <tbody uiTableBody>
                        <tr uiTableRow>
                            <td uiTableCell class="break-words whitespace-normal">
                                {{ longText }}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </section>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableFixtureComponent {
    readonly hydrated = signal(false);
    readonly density = signal<UiTableDensity>('default');
    readonly dark = signal(false);
    readonly rtl = signal(false);
    readonly selected = signal(true);
    readonly sort = signal<'ascending' | 'descending' | null>(null);
    readonly rows: readonly number[] = Array.from({ length: 12 }, (_, index) => index + 1);
    readonly longText = 'LongUnbrokenColumnValue'.repeat(8);

    /**
     * Marks client startup as complete without changing the server-rendered table structure.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set(true));
    }

    /**
     * Toggles the example’s theme, direction, or selection state.
     *
     * @param value The previous boolean state.
     * @returns The opposite state.
     */
    readonly toggle = (value: boolean): boolean => !value;
}
