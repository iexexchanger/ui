import { computed } from '@angular/core';
import { injectUiPreference, type UiPreference } from '../../core/behavior/profile';
import { resolveTableColumns, serializeColumns } from './data-table.columns';
import type { UiDataTableColumn, UiDataTableColumnState } from './data-table.types';

/**
 * Extract only layout attributes from a saved view. A server response must never
 * be allowed to add a column definition, formatter, row data or executable template.
 */
function decodeLayout(value: unknown): readonly UiDataTableColumnState[] | undefined {
    if (!Array.isArray(value) || value.length > 500) return undefined;
    const columns: UiDataTableColumnState[] = [];
    const seen = new Set<string>();
    for (const item of value) {
        const entry: unknown = item;
        if (
            !entry ||
            typeof entry !== 'object' ||
            !('id' in entry) ||
            typeof entry.id !== 'string' ||
            !entry.id ||
            entry.id.length > 150 ||
            seen.has(entry.id)
        )
            return undefined;
        const pin = 'pin' in entry ? entry.pin : undefined;
        seen.add(entry.id);
        columns.push({
            id: entry.id,
            ...(pin === null || pin === 'start' || pin === 'end' ? { pin } : {}),
            ...('hidden' in entry && typeof entry.hidden === 'boolean'
                ? { hidden: entry.hidden }
                : {}),
            ...('width' in entry &&
            typeof entry.width === 'number' &&
            Number.isFinite(entry.width) &&
            entry.width > 0
                ? { width: entry.width }
                : {}),
        });
    }
    return columns;
}

/**
 * Connect the returned value and setter to a Data Table's columnState model. Resolve
 * saved IDs against the current definitions on each schema or access change.
 * @example injectUiTablePreferences('venues', () => this.columns())
 */
export function injectUiTablePreferences<T>(
    key: string,
    columns: () => readonly UiDataTableColumn<T>[],
): UiPreference<readonly UiDataTableColumnState[]> {
    const preference = injectUiPreference<readonly UiDataTableColumnState[]>(
        'table:' + key,
        [],
        decodeLayout,
    );
    return {
        ...preference,
        value: computed(() => {
            const current = columns();
            const saved = preference.value();
            if (!current.length || !saved.length) return [];
            return serializeColumns(resolveTableColumns(current, saved));
        }),
    };
}
