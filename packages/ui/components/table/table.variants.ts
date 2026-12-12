import type { UiTableAlign, UiTableDensity } from './table.types';

/**
 * Let the browser mirror logical sides. `numeric` uses equal-width digits and aligns decimal values
 * to the inline end.
 */
const ALIGNMENT_CLASSES: Readonly<Record<UiTableAlign, string>> = {
    start: 'text-start',
    center: 'text-center',
    end: 'text-end',
    numeric: 'text-end tabular-nums',
};

/**
 * All cells inherit vertical padding without a JavaScript traversal of the rows.
 */
const DENSITY_CLASSES: Readonly<Record<UiTableDensity, string>> = {
    compact: '[--ui-table-cell-padding-y:0.375rem]',
    default: '[--ui-table-cell-padding-y:0.5rem]',
    comfortable: '[--ui-table-cell-padding-y:0.75rem]',
};

/**
 * Resolves logical alignment for a header or data cell.
 *
 * @param align Alignment direction and tabular number mode.
 * @returns Utilities that callers can override through `class`.
 */
export function tableAlignmentClasses(align: UiTableAlign): string {
    return ALIGNMENT_CLASSES[align];
}

/**
 * Sets table density through a single inherited CSS variable.
 *
 * @param density Vertical cell padding preset.
 * @returns A variable utility that requires no child measurements or DOM updates.
 */
export function tableDensityClasses(density: UiTableDensity): string {
    return DENSITY_CLASSES[density];
}
