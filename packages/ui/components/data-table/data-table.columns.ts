import type { UiDataTableColumn, UiDataTableColumnState, UiDataTablePin } from './data-table.types';

/**
 * Normalized column configuration with guaranteed resize bounds.
 */
export interface TableColumn<T> extends Required<UiDataTableColumnState> {
    readonly definition: UiDataTableColumn<T>;
    readonly minWidth: number;
    readonly maxWidth: number;
}

/**
 * Positions consecutive pinned columns relative to logical edges, so RTL requires no document
 * direction checks.
 */
export interface PositionedColumn<T> extends TableColumn<T> {
    readonly start: number | null;
    readonly end: number | null;
    readonly flexible: boolean;
}

/**
 * Accepts only positive, finite CSS dimensions.
 */
function pixels(width: number | undefined, fallback: number): number {
    return width !== undefined && Number.isFinite(width) && width > 0
        ? Math.round(width)
        : fallback;
}

/**
 * Applies saved order to updated definitions. Ignores removed keys, appends new columns to their
 * groups, and keeps required columns visible. If every column is optional and hidden, shows the
 * first.
 * @param columns Current field definitions.
 * @param state Saved widths, order, visibility, and pinning.
 * @throws Error if the list is empty or IDs repeat.
 */
export function resolveTableColumns<T>(
    columns: readonly UiDataTableColumn<T>[],
    state: readonly UiDataTableColumnState[],
): readonly TableColumn<T>[] {
    const remaining = new Map(columns.map((column) => [column.id, column]));
    if (!columns.length || remaining.size !== columns.length || remaining.has('')) {
        throw new Error('UiDataTable: provide at least one column. Each column must have a unique, nonempty id.');
    }
    const resolved: TableColumn<T>[] = [];
    for (const options of [
        ...state,
        ...columns.map(({ id }): UiDataTableColumnState => ({ id })),
    ]) {
        const definition = remaining.get(options.id);
        if (!definition) {
            continue;
        }
        remaining.delete(options.id);
        const minWidth = Math.max(48, pixels(definition.minWidth, 80));
        const maxWidth = Math.max(minWidth, pixels(definition.maxWidth, 960));
        const width = pixels(options.width, pixels(definition.width, 180));
        resolved.push({
            definition,
            id: options.id,
            hidden: definition.hideable !== false && options.hidden === true,
            pin: options.pin === undefined ? (definition.pin ?? null) : options.pin,
            width: Math.min(maxWidth, Math.max(minWidth, width)),
            minWidth,
            maxWidth,
        });
    }
    const rank = new Map<UiDataTablePin, number>([
        ['start', 0],
        [null, 1],
        ['end', 2],
    ]);
    resolved.sort((a, b) => (rank.get(a.pin) ?? 1) - (rank.get(b.pin) ?? 1));
    if (resolved.every((column) => column.hidden)) {
        resolved[0] = { ...resolved[0], hidden: false };
    }
    return resolved;
}

/**
 * Reserves at least 120 px for scrolling when the table overflows, leaving room for a header button
 * and its focus ring between pinned edges. Prioritizes actions at the logical end, then leading
 * fields. Each pinned group stays contiguous from its outer edge.
 *
 * @param visible Visible columns in display order.
 * @param selectionWidth Selection column width on the left in LTR or right in RTL.
 * @param viewportWidth Available width in CSS pixels, or null before measurement.
 * @returns A temporary layout that preserves saved preferences.
 */
function fitPinnedColumns<T>(
    visible: readonly TableColumn<T>[],
    selectionWidth: number,
    viewportWidth: number | null,
): readonly TableColumn<T>[] {
    if (viewportWidth === null) {
        return visible;
    }
    const total = visible.reduce((sum, column) => sum + column.width, selectionWidth);
    if (total <= viewportWidth) {
        return visible;
    }

    const end = visible.filter((column) => column.pin === 'end').reverse();
    const start = visible.filter((column) => column.pin === 'start');
    const retained = new Set<TableColumn<T>>();
    let available = viewportWidth - selectionWidth - 120;
    for (const group of [end, start]) {
        for (const column of group) {
            if (column.width > available) {
                break;
            }
            retained.add(column);
            available -= column.width;
        }
    }
    return visible.map((column) =>
        column.pin && !retained.has(column) ? { ...column, pin: null } : column,
    );
}

/**
 * Computes pinned offsets once per configuration change. The last unpinned column takes the
 * remaining width without stretching pinned columns.
 * @param columns Columns in display order.
 * @param selectionWidth Space reserved for checkboxes at the logical start.
 * @param viewportWidth Measured viewport width in CSS pixels.
 */
export function positionTableColumns<T>(
    columns: readonly TableColumn<T>[],
    selectionWidth: number,
    viewportWidth: number | null = null,
): readonly PositionedColumn<T>[] {
    const visible = fitPinnedColumns(
        columns.filter((column) => !column.hidden),
        selectionWidth,
        viewportWidth,
    );
    let start = selectionWidth;
    let end = 0;
    let flexible: TableColumn<T> | undefined;
    for (const column of visible) {
        if (column.pin === 'end') {
            end += column.width;
        } else if (column.pin === null) {
            flexible = column;
        }
    }
    return visible.map((column) => {
        const left = column.pin === 'start' ? start : null;
        if (column.pin === 'start') {
            start += column.width;
        } else if (column.pin === 'end') {
            end -= column.width;
        }
        return {
            ...column,
            start: left,
            end: column.pin === 'end' ? end : null,
            flexible: column === flexible,
        };
    });
}

/**
 * Removes functions and templates from the settings snapshot before persistence.
 */
export function serializeColumns<T>(columns: readonly TableColumn<T>[]): UiDataTableColumnState[] {
    return columns.map(({ id, hidden, pin, width }) => ({ id, hidden, pin, width }));
}
