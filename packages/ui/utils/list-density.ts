/**
 * Dropdown row density is independent of field size. Compact keeps the original spacing, default
 * uses 36 px rows, and spacious offers a 44 px touch target.
 */
export type UiListDensity = 'compact' | 'default' | 'comfortable';

/**
 * Shared Select and Combobox variables. Options, groups, and search fields inherit them from the
 * panel even inside a portal. TypeScript checks coverage and Tailwind can discover the static
 * classes at build time.
 */
const densityClasses: Readonly<Record<UiListDensity, string>> = {
    compact:
        '[--ui-option-height:1.75rem] [--ui-option-padding-x:0.375rem] [--ui-option-padding-y:0.25rem] [--ui-list-padding:0.25rem] [--ui-list-gap:0rem]',
    default:
        '[--ui-option-height:2.25rem] [--ui-option-padding-x:0.625rem] [--ui-option-padding-y:0.5rem] [--ui-list-padding:0.375rem] [--ui-list-gap:0.125rem]',
    comfortable:
        '[--ui-option-height:2.75rem] [--ui-option-padding-x:0.75rem] [--ui-option-padding-y:0.625rem] [--ui-list-padding:0.5rem] [--ui-list-gap:0.25rem]',
};

/**
 * Returns a complete scale so one class change can resize an open list without measuring it in
 * JavaScript.
 */
export function listDensityClasses(density: UiListDensity): string {
    return densityClasses[density];
}
