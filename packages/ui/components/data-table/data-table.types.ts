import type { TemplateRef } from '@angular/core';
import type { UiTableAlign } from '../table/table.types';

/**
 * Record key independent of page number, index, and object identity.
 */
export type UiDataTableKey = string | number;

/**
 * Unformatted value used for sorting and full-text search.
 */
export type UiDataTableValue = string | number | boolean | null | undefined;

/**
 * Pinning relative to the logical edges, including RTL.
 */
export type UiDataTablePin = 'start' | 'end' | null;

/**
 * Direction and column ID for the single active sort.
 */
export interface UiDataTableSort {
    readonly id: string;
    readonly direction: 'asc' | 'desc';
}

/**
 * Shared snapshot for two-way binding and server requests. Pages start at one. A page size of zero
 * disables client pagination, for example during virtual scrolling.
 */
export interface UiDataTableQuery {
    readonly page?: number;
    readonly pageSize?: number;
    readonly search?: string;
    readonly filters?: Readonly<Record<string, string>>;
    readonly sort?: UiDataTableSort | null;
}

/**
 * Content supplied by the host for a compact record. Selection still belongs to Data Table.
 * @typeParam T Original row type.
 */
export interface UiDataTableSummaryContext<T> {
    readonly $implicit: T;
    readonly key: UiDataTableKey;
    readonly selected: boolean;
}

/**
 * Custom cell template context. The original record is implicit. Named variables expose the value
 * and ID.
 * @typeParam T Record supplied by the application.
 */
export interface UiDataTableCellContext<T> {
    readonly $implicit: T;
    readonly value: UiDataTableValue;
    readonly key: UiDataTableKey;
}

/**
 * Supplies a custom header template with its column definition and current `aria-sort`. The table
 * owns the `th`, sorting label, and filter.
 * @typeParam T Record passed to column functions.
 */
export interface UiDataTableHeaderContext<T> {
    readonly $implicit: UiDataTableColumn<T>;
    readonly direction: 'ascending' | 'descending' | null;
    readonly canHide: boolean;
}

/**
 * Entry for a custom visibility menu. Excludes required fields and marks the last visible column as
 * disabled so it cannot be hidden.
 */
export interface UiDataTableColumnOption {
    readonly id: string;
    readonly header: string;
    readonly visible: boolean;
    readonly disabled: boolean;
}

/**
 * Defines a column independently of the field's location in a record. Supply custom comparison,
 * formatting, or an Angular template for specialized numbers, localized dates, or actions.
 * @typeParam T Table row type.
 */
export interface UiDataTableColumn<T> {
    readonly id: string;
    readonly header: string;
    /** Lower numbers appear first in compact summaries. Equal ranks keep the visible order. */
    readonly priority?: number;
    /** Enable automatic summaries and identify how to present the column in a narrow view. */
    readonly mobileRole?: 'title' | 'subtitle' | 'value' | 'badge' | 'details' | 'action';
    readonly value: (row: T) => UiDataTableValue;
    readonly format?: (value: UiDataTableValue, row: T) => string;
    readonly compare?: (left: T, right: T) => number;
    readonly cell?: TemplateRef<UiDataTableCellContext<T>>;
    /**
     * Replaces the header content, for example with a sort menu. The `header` text still names the
     * column in settings.
     */
    readonly headerCell?: TemplateRef<UiDataTableHeaderContext<T>>;
    readonly align?: UiTableAlign;
    readonly sortable?: boolean;
    readonly filterable?: boolean;
    /**
     * Set to false to keep a utility column visible even after loading saved preferences. It can
     * still move, resize, and pin.
     */
    readonly hideable?: boolean;
    readonly width?: number;
    readonly minWidth?: number;
    readonly maxWidth?: number;
    readonly pin?: UiDataTablePin;
}

/**
 * Serializable preferences in display order. Explicit null clears the column definition's pinning.
 * All dimensions use CSS pixels.
 */
export interface UiDataTableColumnState {
    readonly id: string;
    readonly hidden?: boolean;
    readonly pin?: UiDataTablePin;
    readonly width?: number;
}

/**
 * Single selection allows at most one row. In multiple mode, the header checkbox affects only
 * eligible rows on the current page.
 */
export type UiDataTableSelectionMode = 'none' | 'single' | 'multiple';

/**
 * Labels for commands and supporting controls. Applications can override individual strings without
 * changing Angular's global translations.
 */
export interface UiDataTableLabels {
    readonly search: string;
    readonly filter: string;
    readonly columns: string;
    readonly width: string;
    readonly before: string;
    readonly after: string;
    readonly pin: string;
    readonly start: string;
    readonly end: string;
    readonly unpinned: string;
    readonly selectRow: string;
    readonly selectPage: string;
    readonly first?: string;
    readonly last?: string;
    /**
     * Formats the selection summary for all filtered local results or just the loaded server page.
     * @param selected Selected rows in scope.
     * @param total All records in scope, including disabled rows.
     * @param scope Count scope to explain in the label.
     * @returns Summary text also announced by screen readers.
     */
    readonly selectionSummary?: (
        selected: number,
        total: number,
        scope: 'page' | 'filtered',
    ) => string;
    readonly previous: string;
    readonly next: string;
    readonly pageSize: string;
    readonly loading: string;
}
