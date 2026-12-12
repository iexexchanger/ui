import type {
    UiDataTableColumn,
    UiDataTableKey,
    UiDataTableValue,
    UiDataTableSort,
} from './data-table.types';

/**
 * Pairs the original record with a key shared by rendering, selection, and navigation.
 * @typeParam T Application record type.
 */
export interface TableRecord<T> {
    readonly key: UiDataTableKey;
    readonly row: T;
}

/**
 * Snapshot of a virtual page. Pixel spacers stand in for offscreen rows inside the native `tbody`
 * to preserve total table height.
 */
export interface TableWindow<T> {
    readonly rows: readonly TableRecord<T>[];
    readonly start: number;
    readonly before: number;
    readonly after: number;
}

/**
 * Checks uniqueness once per data change. Duplicate keys would couple unrelated rows during
 * selection and DOM reuse.
 * @param rows Source records in arrival order.
 * @param rowKey Pure function returning a stable, nonempty key.
 * @returns Keyed rows independent of current selection rules.
 * @throws Error if a row cannot be uniquely identified.
 */
export function indexRows<T>(
    rows: readonly T[],
    rowKey: (row: T) => UiDataTableKey,
): readonly TableRecord<T>[] {
    const keys = new Set<UiDataTableKey>();
    return rows.map((row) => {
        const key = rowKey(row);
        if (keys.has(key) || key === '' || (typeof key === 'number' && !Number.isFinite(key))) {
            throw new Error(
                'UiDataTable: expected a unique row key but received "' + key + '".',
            );
        }
        keys.add(key);
        return { row, key };
    });
}

/**
 * Normalizes equivalent input sequences to the same search key.
 */
function normalize(value: UiDataTableValue): string {
    return String(value ?? '')
        .normalize('NFKC')
        .trim()
        .toLowerCase();
}

/**
 * Indexes searchable columns independently of order and visibility. Moving or resizing columns does
 * not rescan all rows.
 * @param rows Rows from a single snapshot.
 * @param columns Original column definitions.
 */
export function buildTableIndex<T>(
    rows: readonly TableRecord<T>[],
    columns: readonly UiDataTableColumn<T>[],
): readonly (readonly string[])[] {
    const searchable = columns.filter((column) => column.filterable !== false);
    return rows.map(({ row }) => searchable.map((column) => normalize(column.value(row))));
}

/**
 * Compares own filter properties regardless of order. Equivalent queries avoid rescanning and
 * sorting the dataset.
 * @param previous Previously applied filters.
 * @param next Filters from the latest application query.
 * @returns Whether column IDs and filter values match.
 */
export function sameColumnFilters(
    previous: Readonly<Record<string, string>> | undefined,
    next: Readonly<Record<string, string>> | undefined,
): boolean {
    if (previous === next) return true;
    const before = previous ?? {};
    const after = next ?? {};
    const keys = Object.keys(before);
    return (
        keys.length === Object.keys(after).length &&
        keys.every((id) => Object.hasOwn(after, id) && before[id] === after[id])
    );
}

/**
 * Requires a global match in at least one field and all individual column conditions. With no
 * conditions, returns the original array without reading the index.
 * @param rows Unsorted source rows.
 * @param columns Available field definitions.
 * @param index Lazy accessor for normalized values.
 * @param search Global query text.
 * @param filters Substrings keyed by column ID.
 */
export function filterRows<T>(
    rows: readonly TableRecord<T>[],
    columns: readonly UiDataTableColumn<T>[],
    index: () => readonly (readonly string[])[],
    search: string,
    filters: Readonly<Record<string, string>> | undefined,
): readonly TableRecord<T>[] {
    const needle = normalize(search);
    const conditions = columns
        .filter((column) => column.filterable !== false)
        .map(({ id }, position) => ({
            position,
            text: normalize(filters && Object.hasOwn(filters, id) ? filters[id] : ''),
        }))
        .filter(({ text }) => text.length > 0);
    if (!needle && !conditions.length) {
        return rows;
    }
    const indexed = index();
    return rows.filter((_, rowIndex) => {
        const cells = indexed[rowIndex];
        return (
            (!needle || cells.some((cell) => cell.includes(needle))) &&
            conditions.every(({ position, text }) => cells[position].includes(text))
        );
    });
}

/**
 * Stably sorts a copy of the rows. Compares numbers numerically and strings using the application's
 * locale. Empty values always come last.
 * @param rows Filtered rows.
 * @param columns Allowed sort keys.
 * @param sort Current direction or original order.
 * @param collator Locale-aware string comparator.
 */
export function sortRows<T>(
    rows: readonly TableRecord<T>[],
    columns: readonly UiDataTableColumn<T>[],
    sort: UiDataTableSort | null,
    collator: Intl.Collator,
): readonly TableRecord<T>[] {
    const column = columns.find((candidate) => candidate.id === sort?.id);
    if (!sort || !column || column.sortable === false) {
        return rows;
    }
    const direction = sort.direction === 'asc' ? 1 : -1;
    const compare = column.compare;
    if (compare) {
        return [...rows].sort((left, right) => direction * compare(left.row, right.row));
    }
    const entries = rows.map((record) => ({ record, value: column.value(record.row) }));
    entries.sort(({ value: left }, { value: right }) => {
        if (left == null || right == null) {
            return Number(left == null) - Number(right == null);
        }
        if (typeof left === 'number' && typeof right === 'number') {
            return direction * (left - right);
        }
        return direction * collator.compare(String(left), String(right));
    });
    return entries.map(({ record }) => record);
}

/**
 * Limits rendering to the viewport plus a buffer on each side. Adjusts the position when the
 * dataset shrinks.
 * @param rows Entire current page.
 * @param first First visible row relative to the page start.
 * @param height Viewport height or null to render all rows.
 * @param pitch Fixed row height in CSS pixels.
 */
export function getTableWindow<T>(
    rows: readonly TableRecord<T>[],
    first: number,
    height: number | null,
    pitch: number,
): TableWindow<T> {
    if (height === null) {
        return { rows, start: 0, before: 0, after: 0 };
    }
    const buffer = 4;
    const count = Math.ceil(height / pitch);
    const visible = Math.min(Math.max(0, first), Math.max(0, rows.length - count));
    const start = Math.max(0, visible - buffer);
    const end = Math.min(rows.length, visible + count + buffer);
    return {
        rows: rows.slice(start, end),
        start,
        before: start * pitch,
        after: (rows.length - end) * pitch,
    };
}
