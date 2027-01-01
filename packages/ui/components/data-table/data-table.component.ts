import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { inspectSetting } from '../../utils/inspection';
import { UI_LOCALE, injectUiText, uiLabel } from '../../utils/locale';
import { UI_PERFORMANCE } from '../../core/behavior/performance';
import { UI_LAYOUT } from '../../core/behavior/layout';
import type { TemplateRef } from '@angular/core';
import type { UiDataTableSummaryContext } from './data-table.types';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    LOCALE_ID,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
    linkedSignal,
    model,
    signal,
    viewChild,
} from '@angular/core';
import {
    UI_TABLE_DEFAULTS,
    UiTableBodyDirective,
    UiTableCellDirective,
    UiTableContainerComponent,
    UiTableDirective,
    UiTableHeadDirective,
    UiTableHeaderDirective,
    UiTableRowDirective,
    type UiTableDensity,
} from '../table';
import { UI_DATA_TABLE_DEFAULTS } from './data-table.defaults';
import { UiDataTableSettingsComponent } from './data-table-settings.component';
import {
    positionTableColumns,
    resolveTableColumns,
    serializeColumns,
    type PositionedColumn,
} from './data-table.columns';
import { tableLabels } from './data-table.labels';
import {
    buildTableIndex,
    filterRows,
    getTableWindow,
    indexRows,
    sameColumnFilters,
    sortRows,
    type TableRecord,
} from './data-table.rows';
import type {
    UiDataTableColumn,
    UiDataTableColumnOption,
    UiDataTableColumnState,
    UiDataTableKey,
    UiDataTableLabels,
    UiDataTableQuery,
    UiDataTableSelectionMode,
    UiDataTableSort,
} from './data-table.types';
import { DATA_TABLE_PITCH, dataTableClasses } from './data-table.variants';

/**
 * Renders a controlled table with native table elements. By default, filters, sorts, and paginates
 * a local array. Opt in to automatic windowing for plain pages with virtualPolicy.
 * Providing `total` delegates processing and page loading to the caller and emits
 * only the query. Pagination arrows follow the local direction while page numbers
 * keep their numeric order.
 * @typeParam T Source record type passed to every column accessor.
 * @uiPart data-table-toolbar data-table-search data-table-selection
 */
@Component({
    selector: 'ui-data-table',
    exportAs: 'uiDataTable',
    imports: [
        UiDraftValueDirective,
        NgTemplateOutlet,
        UiTableContainerComponent,
        UiTableDirective,
        UiTableHeaderDirective,
        UiTableBodyDirective,
        UiTableRowDirective,
        UiTableHeadDirective,
        UiTableCellDirective,
        UiDataTableSettingsComponent,
    ],
    styleUrls: ['./data-table-controls.scss', './data-table.component.scss'],
    template: `
        @if (searchable() || configurable()) {
            <div class="toolbar" data-slot="data-table-toolbar">
                @if (searchable()) {
                    <label class="search">
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                        >
                            <circle cx="10.5" cy="10.5" r="7" />
                            <path d="m16 16 5 5" />
                        </svg>
                        <input
                            #search
                            type="search"
                            data-slot="data-table-search"
                            [attr.aria-label]="text().search"
                            [placeholder]="text().search"
                            [uiDraftValue]="query().search ?? ''"
                            (input)="changeSearch(search.value)"
                        />
                    </label>
                }
                @if (configurable()) {
                    <ui-data-table-settings
                        [columns]="settings()"
                        [labels]="text()"
                        (changed)="columnState.set($event)"
                    />
                }
            </div>
        }
        @if (summaryAvailable()) {
            <button type="button" data-ui-hit-area class="justify-self-start rounded-md border px-3"
                [attr.aria-pressed]="showSummary()" (click)="showSummary.set(!showSummary())">
                {{ localizedSummaryLabel() }}
            </button>
        }
        <ui-table-container
            #viewport
            class="overflow-auto rounded-lg border border-border [overflow-anchor:none]"
            [style.max-height.px]="height()"
            [style.scroll-padding-inline-start.px]="scrollPadding().start"
            [style.scroll-padding-inline-end.px]="scrollPadding().end"
            [aria-label]="localizedAriaLabel()"
        >
            @if (summaryAvailable() && showSummary()) {
                @if (!summary()) {
                    <details class="p-2">
                        <summary class="cursor-pointer py-2">{{ localizedControlsLabel() }}</summary>
                        @for(column of visibleColumns();track column.id) {
                            @if(column.definition.sortable !== false) {
                                <button type="button" data-ui-hit-area class="block min-h-11"
                                    (click)="changeSort(column.id)">{{ column.definition.header }}
                                    @switch(sortDirection(column.id)) {
                                        @case('ascending'){ ↑ }
                                        @case('descending'){ ↓ }
                                    }
                                </button>
                            }
                            @if(columnFilters() && column.definition.filterable !== false){
                                <label class="block">{{column.definition.header}}
                                    <input #filter type="search" class="min-h-11 w-full rounded-md border px-2"
                                        [uiDraftValue]="filterValue(column.id)" (input)="changeFilter(column.id,filter.value)" />
                                </label>
                            }
                        }
                    </details>
                }
                <ul data-slot="data-table-summary" class="min-w-0 divide-y" [attr.aria-label]="localizedAriaLabel()"
                    [attr.aria-busy]="loading() ? 'true' : null">
                    @for (row of visible().rows; track row.key) {
                        @let marked = selected().has(row.key);
                        <li class="flex min-w-0 items-center gap-2 p-3" [attr.data-row-key]="row.key">
                            @if (selectionWidth()) {
                                <label data-ui-hit-area class="inline-flex shrink-0 items-center justify-center">
                                    <input type="checkbox" class="table-check"
                                        [attr.aria-label]="text().selectRow + ' ' + row.key"
                                        [checked]="marked" [disabled]="isRowDisabled(row)"
                                        (change)="selectRow(row)" />
                                </label>
                            }
                            <div class="min-w-0 flex-1 wrap-anywhere">
                                @if(summary(); as custom) {
                                    <ng-container [ngTemplateOutlet]="custom"
                                        [ngTemplateOutletContext]="{ $implicit: row.row, key: row.key, selected: marked }" />
                                } @else {
                                    <ng-template #field let-column>
                                        @let value = column.value(row.row);
                                        <div class="record-field" [attr.data-role]="column.mobileRole">
                                            <span>{{ column.header }}</span>
                                            <bdi>
                                                @if (column.cell; as cell) {
                                                    <ng-container [ngTemplateOutlet]="cell"
                                                        [ngTemplateOutletContext]="{ $implicit: row.row, value, key: row.key }" />
                                                } @else {
                                                    {{ column.format ? column.format(value, row.row) : value }}
                                                }
                                            </bdi>
                                        </div>
                                    </ng-template>
                                    @for (column of cardFields().main; track column.id) {
                                        <ng-container [ngTemplateOutlet]="field" [ngTemplateOutletContext]="{ $implicit: column }" />
                                    }
                                    @if (cardFields().details.length) {
                                        <details>
                                            <summary class="cursor-pointer py-3">{{localizedDetailsLabel()}}</summary>
                                            @for (column of cardFields().details; track column.id) {
                                                <ng-container [ngTemplateOutlet]="field" [ngTemplateOutletContext]="{ $implicit: column }" />
                                            }
                                        </details>
                                    }
                                }
                            </div>
                        </li>
                    } @empty {
                        <li class="p-3">{{ loading() ? text().loading : localizedEmptyText() }}</li>
                    }
                </ul>
            } @else {
            <table
                uiTable
                class="table-fixed border-separate border-spacing-0"
                [density]="density()"
                [attr.aria-label]="localizedAriaLabel()"
                [attr.aria-busy]="loading() ? 'true' : null"
                [attr.aria-rowcount]="totalRows() + 1"
                [style.width.px]="tableWidth()"
                [style.min-width]="hasFlexibleColumn() ? '100%' : null"
            >
                <colgroup>
                    @if (selectionWidth()) {
                        <col [style.width.px]="selectionWidth()" />
                    }
                    @for (column of visibleColumns(); track column.id) {
                        <col
                            [attr.data-column]="column.id"
                            [style.width.px]="column.flexible ? null : column.width"
                        />
                    }
                </colgroup>
                <thead uiTableHeader class="sticky top-0 z-20 bg-background">
                    <tr uiTableRow aria-rowindex="1">
                        @if (selectionWidth()) {
                            <th
                                uiTableHead
                                scope="col"
                                class="sticky start-0 z-10 bg-background"
                                data-pinned="start"
                                align="center"
                            >
                                @if (selectionMode() === 'multiple') {
                                    <label class="absolute inset-0 grid place-items-center">
                                        <input
                                            type="checkbox"
                                            class="table-check"
                                            [attr.aria-label]="text().selectPage"
                                            [checked]="selection().all"
                                            [indeterminate]="selection().some && !selection().all"
                                            [disabled]="!selection().available.length || loading()"
                                            (change)="selectPage()"
                                        />
                                    </label>
                                } @else {
                                    <span class="sr-only">{{ text().selectRow }}</span>
                                }
                            </th>
                        }
                        @for (column of visibleColumns(); track column.id) {
                            <th
                                uiTableHead
                                scope="col"
                                class="bg-background"
                                [class.sticky]="column.pin !== null"
                                [attr.data-pinned]="column.pin"
                                [class.z-10]="column.pin !== null"
                                [style.inset-inline-start.px]="column.start"
                                [style.inset-inline-end.px]="column.end"
                                [align]="column.definition.align ?? 'start'"
                                [attr.aria-sort]="sortDirection(column.id)"
                                [attr.data-column]="column.id"
                            >
                                @if (column.definition.headerCell; as header) {
                                    <ng-container
                                        [ngTemplateOutlet]="header"
                                        [ngTemplateOutletContext]="{
                                            $implicit: column.definition,
                                            direction: sortDirection(column.id),
                                            canHide:
                                                column.definition.hideable !== false &&
                                                visibleColumns().length > 1,
                                        }"
                                    />
                                } @else if (column.definition.sortable !== false) {
                                    <button
                                        type="button"
                                        class="sort"
                                        [class.sort-end]="
                                            column.definition.align === 'numeric' ||
                                            column.definition.align === 'end'
                                        "
                                        (click)="changeSort(column.id)"
                                    >
                                        <span class="truncate">{{ column.definition.header }}</span>
                                        <svg
                                            aria-hidden="true"
                                            class="size-4 shrink-0"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            stroke-width="2"
                                            stroke-linecap="round"
                                            stroke-linejoin="round"
                                        >
                                            @switch (sortDirection(column.id)) {
                                                @case ('ascending') {
                                                    <path d="M12 20V4m-6 6 6-6 6 6" />
                                                }
                                                @case ('descending') {
                                                    <path d="M12 4v16m-6-6 6 6 6-6" />
                                                }
                                                @default {
                                                    <path d="m7 9 5-5 5 5m-10 6 5 5 5-5" />
                                                }
                                            }
                                        </svg>
                                    </button>
                                } @else {
                                    <span class="block truncate">
                                        {{ column.definition.header }}
                                    </span>
                                }
                                @if (columnFilters() && column.definition.filterable !== false) {
                                    <input
                                        #filter
                                        type="search"
                                        [placeholder]="text().filter"
                                        [attr.data-filter]="column.id"
                                        [attr.aria-label]="
                                            text().filter + ' ' + column.definition.header
                                        "
                                        [uiDraftValue]="filterValue(column.id)"
                                        (input)="changeFilter(column.id, filter.value)"
                                    />
                                }
                            </th>
                        }
                    </tr>
                </thead>
                <tbody uiTableBody [style.height.px]="bodyHeight()">
                    @if (useVirtualRows()) {
                        <tr aria-hidden="true">
                            <td [attr.colspan]="span()" [style.height.px]="visible().before"></td>
                        </tr>
                    }
                    @for (row of visible().rows; track row.key; let index = $index) {
                        @let marked = selected().has(row.key);
                        <tr
                            uiTableRow
                            [selected]="marked"
                            [attr.data-row-key]="row.key"
                            [attr.aria-rowindex]="pageOffset() + visible().start + index + 2"
                            [style.height.px]="pitch()"
                        >
                            @if (selectionWidth()) {
                                <td
                                    uiTableCell
                                    align="center"
                                    class="sticky start-0 z-10"
                                    data-pinned="start"
                                    [style.padding-block.px]="useVirtualRows() ? 0 : null"
                                >
                                    <label class="absolute inset-0 grid place-items-center">
                                        <input
                                            type="checkbox"
                                            class="table-check"
                                            [attr.aria-label]="text().selectRow + ' ' + row.key"
                                            [checked]="marked"
                                            [disabled]="isRowDisabled(row)"
                                            (change)="selectRow(row)"
                                        />
                                    </label>
                                </td>
                            }
                            @for (column of visibleColumns(); track column.id) {
                                <td
                                    uiTableCell
                                    [class.sticky]="column.pin !== null"
                                    [attr.data-pinned]="column.pin"
                                    [class.z-10]="column.pin !== null"
                                    [style.inset-inline-start.px]="column.start"
                                    [style.inset-inline-end.px]="column.end"
                                    [style.padding-block.px]="useVirtualRows() ? 0 : null"
                                    [align]="column.definition.align ?? 'start'"
                                    [attr.data-column]="column.id"
                                >
                                    @let value = column.definition.value(row.row);
                                    <div
                                        [class.truncate]="useVirtualRows()"
                                        [class.break-words]="!useVirtualRows()"
                                        [style.max-height.px]="useVirtualRows() ? pitch() - 1 : null"
                                    >
                                        @if (column.definition.cell; as cell) {
                                            <ng-container
                                                [ngTemplateOutlet]="cell"
                                                [ngTemplateOutletContext]="{
                                                    $implicit: row.row,
                                                    value,
                                                    key: row.key,
                                                }"
                                            />
                                        } @else if (column.definition.format; as format) {
                                            {{ format(value, row.row) }}
                                        } @else {
                                            {{ value }}
                                        }
                                    </div>
                                </td>
                            }
                        </tr>
                    } @empty {
                        <tr>
                            <td
                                uiTableCell
                                align="center"
                                class="py-8 text-muted-foreground"
                                [attr.colspan]="span()"
                            >
                                {{ loading() ? text().loading : localizedEmptyText() }}
                            </td>
                        </tr>
                    }
                    @if (useVirtualRows()) {
                        <tr aria-hidden="true">
                            <td [attr.colspan]="span()" [style.height.px]="visible().after"></td>
                        </tr>
                    }
                </tbody>
            </table>
            }
        </ui-table-container>
        @if (pageSize()) {
            <nav data-slot="data-table-pagination" [attr.aria-label]="localizedAriaLabel()">
                @if (selectionMode() === 'multiple') {
                    <span
                        class="me-auto text-muted-foreground"
                        data-slot="data-table-selection"
                        aria-live="polite"
                    >
                        {{ selectionLabel() }}
                    </span>
                }
                @if (!simplePagination()) {
                    <label class="page-size">
                        {{ text().pageSize }}
                        <span class="table-choice">
                            <select
                                #size
                                [attr.aria-label]="text().pageSize"
                                [disabled]="loading()"
                                (change)="changePageSize(size.value)"
                            >
                                @for (option of sizes(); track option) {
                                    <option [value]="option" [selected]="option === pageSize()">
                                        {{ option }}
                                    </option>
                                }
                            </select>
                        </span>
                    </label>
                }
                <div class="pages">
                    @if (!simplePagination()) {
                        <button
                            type="button"
                            data-slot="data-table-first"
                            [attr.aria-label]="text().first"
                            [disabled]="page() <= 1 || loading()"
                            (click)="changeQuery({ page: 1 })"
                        >
                            <svg
                                aria-hidden="true"
                                class="size-4 [&:dir(rtl)]:rotate-180"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >
                                <path d="m11 6-6 6 6 6m8-12-6 6 6 6" />
                            </svg>
                        </button>
                    }
                    <button
                        type="button"
                        [class.px-3]="simplePagination()"
                        [class.w-8]="!simplePagination()"
                        [attr.aria-label]="text().previous"
                        data-slot="data-table-previous"
                        [disabled]="page() <= 1 || loading()"
                        (click)="changeQuery({ page: page() - 1 })"
                    >
                        @if (simplePagination()) {
                            {{ text().previous }}
                        } @else {
                            <svg
                                aria-hidden="true"
                                class="size-4 [&:dir(rtl)]:rotate-180"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >
                                <path d="m15 6-6 6 6 6" />
                            </svg>
                        }
                    </button>
                    <span
                        role="status"
                        dir="ltr"
                        class="tabular-nums"
                        [class.sr-only]="simplePagination()"
                    >
                        {{ page() }} / {{ pages() }}
                    </span>
                    <button
                        type="button"
                        [class.px-3]="simplePagination()"
                        [class.w-8]="!simplePagination()"
                        [attr.aria-label]="text().next"
                        data-slot="data-table-next"
                        [disabled]="page() >= pages() || loading()"
                        (click)="changeQuery({ page: page() + 1 })"
                    >
                        @if (simplePagination()) {
                            {{ text().next }}
                        } @else {
                            <svg
                                aria-hidden="true"
                                class="size-4 [&:dir(rtl)]:rotate-180"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >
                                <path d="m9 6 6 6-6 6" />
                            </svg>
                        }
                    </button>
                    @if (!simplePagination()) {
                        <button
                            type="button"
                            data-slot="data-table-last"
                            [attr.aria-label]="text().last"
                            [disabled]="page() >= pages() || loading()"
                            (click)="changeQuery({ page: pages() })"
                        >
                            <svg
                                aria-hidden="true"
                                class="size-4 [&:dir(rtl)]:rotate-180"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >
                                <path d="m5 6 6 6-6 6m8-12 6 6-6 6" />
                            </svg>
                        </button>
                    }
                </div>
            </nav>
        }
    `,
    host: {
        'data-slot': 'data-table',
        '[class]': 'hostClasses()',
        '[attr.aria-label]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDataTableComponent<T> {
    private readonly translateUi = injectUiText();
    private readonly settingsDefaults = inject(UI_DATA_TABLE_DEFAULTS, { optional: true });

    /**
     * Complete local dataset or a single page returned by the server.
     */
    readonly rows = input.required<readonly T[]>();

    /**
     * Columns in initial order with their accessors and display functions.
     */
    readonly columns = input.required<readonly UiDataTableColumn<T>[]>();

    /**
     * Stable, unique row key independent of array position.
     */
    readonly rowKey = input.required<(row: T) => UiDataTableKey>();
    /**
     * Optional compact record template. The native table remains available through the view
     * switch. Fixed-pitch virtual lists keep their table layout at every width.
     */
    readonly summary = input<TemplateRef<UiDataTableSummaryContext<T>> | null>(null);
    /**
     * Show the summary switch below this local viewport width in CSS pixels. Zero disables it.
     */
    readonly summaryBreakpoint = input(inject(UI_LAYOUT).mobile ?? 640);
    /**
     * Keep the table, show cards or infer cards from column metadata.
     * An explicit summary template has precedence over generated fields.
     */
    readonly compactView = input(inject(UI_LAYOUT).table ?? 'auto');
    /**
     * Names the disclosure for lower-priority fields.
     */
    readonly detailsLabel = input('Details');
    protected readonly localizedDetailsLabel = uiLabel(
        this.detailsLabel, 'ui.dataTable.detailsLabel', 'Details', 'Подробности',
    );
    /**
     * Labels the compact sorting and filter controls.
     */
    readonly controlsLabel = input('Sort and filter');
    protected readonly localizedControlsLabel = uiLabel(
        this.controlsLabel, 'ui.dataTable.controlsLabel', 'Sort and filter', 'Сортировка и фильтры',
    );
    /**
     * Accessible and visible name for the pressed summary toggle.
     */
    readonly summaryLabel = input('Summary');
    protected readonly localizedSummaryLabel = uiLabel(
        this.summaryLabel, 'ui.dataTable.summaryLabel', 'Summary', 'Сводка',
    );

    /**
     * Accessible name for the native table and its scrolling region.
     */
    readonly ariaLabel = input<string>($localize`:@@ui.dataTable.label:Таблица данных`, {
        alias: 'aria-label',
    });
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.dataTable.label', 'Data table');

    /**
     * Message shown when the page is empty and no load is pending. A scoped empty string is valid.
     */
    readonly emptyText = input<string>(
        this.settingsDefaults?.emptyText ?? $localize`:@@ui.dataTable.empty:Нет данных`,
    );
    protected readonly localizedEmptyText = this.settingsDefaults?.emptyText !== undefined ? this.emptyText : uiLabel(this.emptyText, 'ui.dataTable.empty', 'No data');

    /**
     * Overrides individual localized labels.
     */
    readonly labels = input<Partial<UiDataTableLabels>>({});

    /**
     * Current query. `queryChange` emits once per user action, including any page reset triggered
     * by search, sorting, or a page size change. An omitted size uses the scoped size or 10.
     */
    readonly query = model<UiDataTableQuery>({});

    /**
     * Available page sizes. Retains the current size even if omitted, discarding duplicates and
     * values other than positive integers.
     */
    readonly pageSizeOptions = input<readonly number[]>([10, 25, 50, 100]);

    /**
     * Shows only adjacent page controls and the selection count. Both modes announce the current
     * page to screen readers.
     */
    readonly simplePagination = input(false, { transform: booleanAttribute });

    /**
     * Column order, width, pinning, and visibility independent of row data.
     */
    readonly columnState = model<readonly UiDataTableColumnState[]>([]);

    /**
     * Selected keys across pages, including rows temporarily out of view.
     */
    readonly selectedKeys = model<readonly UiDataTableKey[]>([]);

    /**
     * Adds row selection checkboxes. The column takes no space when selection is off.
     */
    readonly selectionMode = input<UiDataTableSelectionMode>('none');

    /**
     * Excludes specific records from individual and bulk selection.
     */
    readonly rowDisabled = input<((row: T) => boolean) | null>(null);

    /**
     * Server-filtered record count. Any number, including zero, disables client-side processing.
     * Null enables local mode.
     */
    readonly total = input<number | null>(null);

    /**
     * Indicates loading and blocks selection of stale rows.
     */
    readonly loading = input(false, { transform: booleanAttribute });

    /**
     * Shows a global search field unless disabled by a scoped default or input. External query
     * binding works without it.
     */
    readonly searchable = input(this.settingsDefaults?.searchable ?? true, {
        transform: booleanAttribute,
    });

    /**
     * Adds text filters to searchable column headers.
     */
    readonly columnFilters = input(false, { transform: booleanAttribute });

    /**
     * Enables menu controls for order, size, pinning, and visibility.
     */
    readonly configurable = input(true, { transform: booleanAttribute });

    /**
     * Limits the DOM to a window of fixed-height rows. Long content truncates to one line. Custom
     * templates must fit that height.
     */
    readonly virtual = input(false, { transform: booleanAttribute });

    /**
     * In auto mode, allow the performance profile to window pages with at least 100 plain rows.
     * Compact cards and custom templates keep their natural height. Setting virtual to true
     * always requests a fixed-height window, including for custom templates.
     * @defaultValue manual
     */
    readonly virtualPolicy = input<'manual' | 'auto'>('manual');

    /**
     * Maximum virtual viewport height in CSS pixels.
     */
    readonly viewportHeight = input<number>(360);

    /**
     * Controls cell padding and virtual row height. Inherits the native table density setting.
     */
    readonly density = input<UiTableDensity>(
        inject(UI_TABLE_DEFAULTS, { optional: true })?.density ?? 'default',
    );

    /**
     * Additional classes for the component root.
     */
    readonly className = input<string>('', { alias: 'class' });

    private readonly defaults = computed(() => tableLabels(this.translateUi));
    private readonly locale = inject(LOCALE_ID);
    private readonly region = inject(UI_LOCALE);
    private readonly collator = computed(() => new Intl.Collator(this.region().locale ?? this.locale, { numeric: true }));
    private readonly performance = inject(UI_PERFORMANCE, { optional: true });
    private readonly viewport = viewChild.required<
        UiTableContainerComponent,
        ElementRef<HTMLElement>
    >('viewport', { read: ElementRef });
    protected readonly text = computed<Required<UiDataTableLabels>>(() => ({
        ...this.defaults(),
        ...this.labels(),
    }));
    protected readonly hostClasses = computed(() => dataTableClasses(this.className()));
    protected readonly settings = computed(() =>
        resolveTableColumns(this.columns(), this.columnState()),
    );
    protected readonly selectionWidth = computed(() => (this.selectionMode() === 'none' ? 0 : 48));
    private readonly viewportWidth = signal<number | null>(null);
    private readonly supportsCards = computed(() => {
        if (this.compactView() === 'table') return false;
        return !!this.summary() || this.compactView() === 'cards'
            || this.columns().some(column => column.mobileRole !== undefined || column.priority !== undefined);
    });
    /**
     * Make the same layout decision for spacers, row styles, scrolling and accessible summaries.
     * Count the current page after filtering so small result sets regain their natural height.
     */
    protected readonly useVirtualRows = computed(() => {
        if (this.virtual()) return true;
        if (this.virtualPolicy() !== 'auto' || this.performance?.().virtualization === false) {
            return false;
        }
        if (this.currentRows().length < 100 || this.supportsCards() || this.summary()) return false;
        return !this.columns().some((column) => column.cell || column.headerCell);
    });
    protected readonly cardFields = computed(() => {
        const ordered = this.visibleColumns().map(item => item.definition)
            .sort((left,right) => (left.priority ?? Infinity) - (right.priority ?? Infinity));
        return {
            main: ordered.filter(column => column.mobileRole !== 'details'),
            details: ordered.filter(column => column.mobileRole === 'details'),
        };
    });
    protected readonly summaryAvailable = computed(() => {
        const width = this.viewportWidth();
        return this.supportsCards() && !this.useVirtualRows() && width !== null && width < this.summaryBreakpoint();
    });
    protected readonly showSummary = signal(true);
    private readonly hasPinnedColumns = computed(() =>
        this.settings().some((column) => !column.hidden && column.pin !== null),
    );
    protected readonly visibleColumns = computed<readonly PositionedColumn<T>[]>(() =>
        positionTableColumns(this.settings(), this.selectionWidth(), this.viewportWidth()),
    );
    /**
     * Reserves focus space between pinned cells. Logical padding supports RTL without DOM
     * measurements during SSR.
     */
    protected readonly scrollPadding = computed(() => {
        const padding = { start: this.selectionWidth(), end: 0 };
        for (const column of this.visibleColumns()) {
            if (column.pin) padding[column.pin] += column.width;
        }
        return padding;
    });
    /**
     * Exposes external menu entries backed by the built-in panel's settings. Required columns
     * remain available in the table.
     */
    readonly columnOptions = computed<readonly UiDataTableColumnOption[]>(() => {
        const lastVisible = this.visibleColumns().length === 1;
        return this.settings()
            .filter(({ definition }) => definition.hideable !== false)
            .map(({ id, definition, hidden }) => ({
                id,
                header: definition.header,
                visible: !hidden,
                disabled: lastVisible && !hidden,
            }));
    });
    protected readonly span = computed(
        () => this.visibleColumns().length + Number(this.selectionWidth() > 0),
    );
    protected readonly hasFlexibleColumn = computed(() =>
        this.visibleColumns().some((column) => column.flexible),
    );
    protected readonly tableWidth = computed(() =>
        this.visibleColumns().reduce(
            (width, column) => width + column.width,
            this.selectionWidth(),
        ),
    );

    private readonly records = computed(() => indexRows(this.rows(), this.rowKey()));
    private readonly searchIndex = computed(() => buildTableIndex(this.records(), this.columns()));
    private readonly search = computed(() => this.query().search ?? '');
    private readonly filters = computed(() => this.query().filters, { equal: sameColumnFilters });
    /**
     * Reflects actual order after column definitions change. The data owner controls sorting in
     * server mode.
     */
    private readonly sort = computed(
        () => {
            const sort = this.query().sort ?? null;
            if (sort && this.total() === null) {
                const column = this.columns().find(({ id }) => id === sort.id);
                if (!column || column.sortable === false) return null;
            }
            return sort;
        },
        {
            equal: (before, after) =>
                before?.id === after?.id && before?.direction === after?.direction,
        },
    );
    private readonly filtered = computed(() =>
        this.total() !== null
            ? this.records()
            : filterRows(
                  this.records(),
                  this.columns(),
                  this.searchIndex,
                  this.search(),
                  this.filters(),
              ),
    );
    private readonly ordered = computed(() =>
        this.total() !== null || !this.sort()
            ? this.filtered()
            : sortRows(this.filtered(), this.columns(), this.sort(), this.collator()),
    );

    protected readonly totalRows = computed(() => {
        const total = this.total();
        if (total === null) {
            return this.filtered().length;
        }
        return Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
    });
    protected readonly pageSize = computed(() => {
        const requested = this.query().pageSize ?? this.settingsDefaults?.pageSize ?? 10;
        if (requested === 0 && this.total() === null) {
            return 0;
        }
        return Number.isSafeInteger(requested) && requested > 0 ? requested : 10;
    });
    protected readonly sizes = computed(() => {
        const options = new Set([...this.pageSizeOptions(), this.pageSize()]);
        return [...options]
            .filter((size) => Number.isSafeInteger(size) && size > 0)
            .sort((a, b) => a - b);
    });
    protected readonly pages = computed(() =>
        this.pageSize() ? Math.max(1, Math.ceil(this.totalRows() / this.pageSize())) : 1,
    );
    protected readonly page = computed(() => {
        const requested = this.query().page ?? 1;
        return Number.isSafeInteger(requested) ? Math.min(Math.max(requested, 1), this.pages()) : 1;
    });
    protected readonly pageOffset = computed(() => (this.page() - 1) * this.pageSize());
    private readonly currentRows = computed(() => {
        const ordered = this.ordered();
        if (this.total() !== null || !this.pageSize()) {
            return ordered;
        }
        return ordered.slice(this.pageOffset(), this.pageOffset() + this.pageSize());
    });

    /**
     * When switching from multiple to single selection, display the first key and defer parent
     * model updates until the user makes a choice.
     */
    protected readonly selected = computed(() => {
        const keys = this.selectedKeys();
        return new Set(this.selectionMode() === 'single' ? keys.slice(0, 1) : keys);
    });
    /**
     * The count is independent of sorting and local pagination. Keys for deleted or filtered-out
     * records remain in the model but do not count toward the total.
     */
    protected readonly selectionLabel = computed(() => {
        const rows = this.filtered();
        const keys = this.selected();
        let count = 0;
        if (keys.size) {
            for (const row of rows) {
                if (keys.has(row.key)) count++;
            }
        }
        return this.text().selectionSummary(
            count,
            rows.length,
            this.total() === null ? 'filtered' : 'page',
        );
    });
    /**
     * Evaluates selection rules after filtering and pagination. Changing permissions preserves the
     * cell index and sort order. Checkbox clicks reuse the eligible rows.
     */
    private readonly pageSelection = computed(() => {
        const disabled = this.rowDisabled();
        const rows = this.currentRows();
        const blocked = new Set<UiDataTableKey>();
        if (!disabled) return { available: rows, blocked };
        const available: TableRecord<T>[] = [];
        for (const record of rows) {
            if (disabled(record.row)) {
                blocked.add(record.key);
            } else {
                available.push(record);
            }
        }
        return { available, blocked };
    });
    protected readonly selection = computed(() => {
        const { available } = this.pageSelection();
        const keys = this.selected();
        return {
            available,
            all: available.length > 0 && available.every(({ key }) => keys.has(key)),
            some: available.some(({ key }) => keys.has(key)),
        };
    });
    protected readonly pitch = computed(() => DATA_TABLE_PITCH[this.density()]);
    /**
     * Reserve space while rows and spacers update in separate DOM operations. Otherwise WebKit may
     * measure a temporarily shorter `tbody` and reset scrolling. Height covers only the current
     * page and excludes the header.
     */
    protected readonly bodyHeight = computed(() =>
        this.useVirtualRows() ? this.currentRows().length * this.pitch() : null,
    );
    protected readonly height = computed(() => {
        if (!this.useVirtualRows()) {
            return null;
        }
        const height = this.viewportHeight();
        return Number.isFinite(height) ? Math.max(120, Math.floor(height)) : 360;
    });
    /**
     * Query or geometry changes start a new page. Refreshing data alone keeps the current page in
     * place.
     */
    private readonly viewportPage = computed(() => ({
        search: this.search(),
        filters: this.filters(),
        sort: this.sort(),
        page: this.page(),
        pageSize: this.pageSize(),
        pitch: this.pitch(),
        virtual: this.useVirtualRows(),
    }));
    private readonly windowData = computed(() => ({
        page: this.viewportPage(),
        rows: this.currentRows(),
    }));
    /**
     * Preserve the visible row on refresh if its key stays at the same position. Null resets native
     * scrolling. Zero allows a partial offset within the first row.
     */
    private readonly firstVisible = linkedSignal<ReturnType<typeof this.windowData>, number | null>(
        {
            source: this.windowData,
            computation: (current, previous) => {
                if (!previous || previous.source.page !== current.page) return null;
                const first = previous.value ?? 0;
                const anchor = current.rows[first];
                return anchor && anchor.key === previous.source.rows[first]?.key ? first : null;
            },
        },
    );
    protected readonly visible = computed(() =>
        getTableWindow(this.currentRows(), this.firstVisible() ?? 0, this.height(), this.pitch()),
    );

    /**
     * Resets native scrolling only when the page changes or the visible row disappears. Removes the
     * passive listener when virtualization stops or the table is destroyed. Measurements and
     * listeners run only in the browser.
     */
    constructor() {
        inspectSetting(UI_TABLE_DEFAULTS, 'density', 'default', this.density);
        inspectSetting(UI_DATA_TABLE_DEFAULTS, 'searchable', true, this.searchable);
        // Measures the table viewport itself, including inside narrow dialogs. The subscription is
        // independent of row count and ends when pinning is disabled.
        afterRenderEffect((onCleanup) => {
            if (!this.hasPinnedColumns() && !this.supportsCards()) {
                this.viewportWidth.set(null);
                return;
            }
            const viewport = this.viewport().nativeElement;
            this.viewportWidth.set(viewport.clientWidth || null);
            const Observer = viewport.ownerDocument.defaultView?.ResizeObserver;
            if (typeof Observer !== 'function') {
                return;
            }
            const observer = new Observer(([entry]) => {
                this.viewportWidth.set(entry.contentRect.width || null);
            });
            observer.observe(viewport);
            onCleanup(() => observer.disconnect());
        });

        afterRenderEffect(() => {
            this.windowData();
            if (this.firstVisible() === null) {
                this.viewport().nativeElement.scrollTop = 0;
            }
        });

        // A template scroll handler would check every visible cell on each event. A passive
        // listener updates the view only when the whole-row index changes and runs only during
        // virtualization.
        afterRenderEffect((onCleanup) => {
            if (!this.useVirtualRows()) {
                return;
            }
            const element = this.viewport().nativeElement;
            const pitch = this.pitch();

            /**
             * Horizontal scrolling and small vertical movements leave the row index unchanged.
             * Equal signal values skip rendering.
             */
            const updateWindow = (): void => {
                const first = Math.max(0, Math.floor(element.scrollTop / pitch));
                if (first !== (this.firstVisible() ?? 0)) {
                    this.firstVisible.set(first);
                }
            };
            element.addEventListener('scroll', updateWindow, { passive: true });
            onCleanup(() => element.removeEventListener('scroll', updateWindow));
        });

        // On Tab, browsers may treat a button behind a pinned cell as visible despite
        // `scroll-padding`. One shared listener handles focus without rerendering rows.
        afterRenderEffect((onCleanup) => {
            const { start, end } = this.scrollPadding();
            if (!start && !end) return;
            const viewport = this.viewport().nativeElement;
            const view = viewport.ownerDocument.defaultView;
            if (!view) return;

            /**
             * Reveals the focused control between pinned columns without scrolling the document.
             * @param event Focus entering a header or cell control.
             */
            const revealFocus = (event: FocusEvent): void => {
                const target = event.target;
                if (
                    !(target instanceof view.Element) ||
                    target === viewport ||
                    !target.matches(':focus-visible') ||
                    target.closest('th.sticky, td.sticky') ||
                    viewport.scrollWidth <= viewport.clientWidth
                ) {
                    return;
                }
                const available = viewport.clientWidth - start - end;
                if (available <= 0) return;
                const rtl = view.getComputedStyle(viewport).direction === 'rtl';
                const edge = viewport.getBoundingClientRect().left + viewport.clientLeft;
                const freeLeft = edge + (rtl ? end : start);
                const rect = target.getBoundingClientRect();
                // Reserve up to 6 px for the focus outline and offset. If the control exceeds the
                // available width, a negative inset centers it.
                const gap = Math.min(6, (available - rect.width) / 2);
                const left = freeLeft + gap;
                const right = freeLeft + available - gap;
                if (rect.left < left) {
                    viewport.scrollLeft += rect.left - left;
                } else if (rect.right > right) {
                    viewport.scrollLeft += rect.right - right;
                }
            };
            viewport.addEventListener('focusin', revealFocus);
            onCleanup(() => viewport.removeEventListener('focusin', revealFocus));
        });
    }

    /**
     * Emits related changes together so updating a filter and resetting the page require only one
     * server request.
     * @param patch Changed query fields or target page.
     */
    protected changeQuery(patch: UiDataTableQuery): void {
        this.query.set({ ...this.query(), page: 1, pageSize: this.pageSize(), ...patch });
    }

    /**
     * Accepts only a page size offered by the native select.
     */
    protected changePageSize(value: string): void {
        const size = Number(value);
        if (this.sizes().includes(size)) {
            this.changeQuery({ pageSize: size });
        }
    }

    /**
     * Preserves the current page when the native search field repeats its value.
     * @param text Raw query text passed to the server request handler.
     */
    protected changeSearch(text: string): void {
        if (text !== this.search()) {
            this.changeQuery({ search: text });
        }
    }

    /**
     * Reads a filter without consulting inherited properties.
     * @param id Column ID, including names such as `constructor`.
     * @returns Current text or an empty string for an absent filter.
     */
    protected filterValue(id: string): string {
        const filters = this.filters();
        return filters && Object.hasOwn(filters, id) ? filters[id] : '';
    }

    /**
     * Updates a column filter from a built-in or external field. Missing and empty values are
     * equivalent. Repeating a value preserves the page and emits no query.
     * @param id Searchable column ID.
     * @param text Filter text. An empty value removes the condition.
     */
    changeFilter(id: string, text: string): void {
        if (!this.columns().some((column) => column.id === id && column.filterable !== false)) {
            return;
        }
        if (this.filterValue(id) === text) {
            return;
        }
        const filters: Record<string, string> = { ...this.filters(), [id]: text };
        if (!text) {
            delete filters[id];
        }
        this.changeQuery({ filters });
    }

    /**
     * Changes visibility from an external menu while preserving order, width, and pinning.
     * @param id ID of an entry in `columnOptions`.
     * @param visible Whether to show the column. The last visible column cannot be hidden.
     */
    setColumnVisible(id: string, visible: boolean): void {
        const option = this.columnOptions().find((column) => column.id === id);
        if (!option || option.disabled || option.visible === visible) {
            return;
        }
        const next = serializeColumns(this.settings());
        const index = next.findIndex((column) => column.id === id);
        next[index] = { ...next[index], hidden: !visible };
        this.columnState.set(next);
    }

    /**
     * Applies `aria-sort` only to the actively sorted header.
     */
    protected sortDirection(id: string): 'ascending' | 'descending' | null {
        const sort = this.sort();
        if (sort?.id !== id) {
            return null;
        }
        return sort.direction === 'asc' ? 'ascending' : 'descending';
    }

    /**
     * Cycles through ascending, descending, and original order, returning to the first page.
     */
    protected changeSort(id: string): void {
        const previous = this.sortDirection(id);
        if (previous === 'descending') {
            this.setSort(id, null);
            return;
        }
        this.setSort(id, previous === 'ascending' ? 'desc' : 'asc');
    }

    /**
     * Sets an explicit order, for example from a custom header menu. Repeating the current order
     * preserves the page and emits no query.
     * @param id Sortable column ID.
     * @param direction Ascending or descending order. Null clears sorting for this column.
     */
    setSort(id: string, direction: UiDataTableSort['direction'] | null): void {
        const column = this.columns().find((entry) => entry.id === id);
        if (!column || column.sortable === false) {
            return;
        }
        const active = this.sort();
        const current = active?.id === id ? active.direction : null;
        if (current !== direction) {
            this.changeQuery({ sort: direction === null ? null : { id, direction } });
        }
    }

    /**
     * Checks selection permissions independently of the data index.
     * @param record Record on the current page.
     * @returns Whether loading or an application rule prevents selection changes.
     */
    protected isRowDisabled(record: TableRecord<T>): boolean {
        return this.loading() || this.pageSelection().blocked.has(record.key);
    }

    /**
     * Toggles a stable key. Multiple selection preserves other pages and single selection keeps at
     * most one key.
     * @param record Record associated with the changed checkbox.
     */
    protected selectRow(record: TableRecord<T>): void {
        if (this.isRowDisabled(record)) {
            return;
        }
        const keys = new Set(this.selected());
        if (keys.has(record.key)) {
            keys.delete(record.key);
        } else {
            if (this.selectionMode() === 'single') {
                keys.clear();
            }
            keys.add(record.key);
        }
        this.selectedKeys.set([...keys]);
    }

    /**
     * Selects all eligible rows on this page, including virtual rows outside the DOM. Ignores
     * events during page changes and preserves keys for disabled rows and other pages.
     */
    protected selectPage(): void {
        if (this.loading() || this.selectionMode() !== 'multiple') {
            return;
        }
        const { all, available } = this.selection();
        if (!available.length) return;
        const keys = new Set(this.selected());
        for (const record of available) {
            if (all) {
                keys.delete(record.key);
            } else {
                keys.add(record.key);
            }
        }
        this.selectedKeys.set([...keys]);
    }
}
