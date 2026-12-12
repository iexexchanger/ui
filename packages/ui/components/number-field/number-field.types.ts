/**
 * Supports reversible standard `Intl` formats. Compact, scientific, and engineering display modes
 * are unsupported. Editable text uses a separate precise representation that accepts ordinary `e`
 * exponents.
 */
export type UiNumberFieldFormatOptions = Omit<
    Intl.NumberFormatOptions,
    'notation' | 'compactDisplay'
> & {
    readonly notation?: 'standard';
};

/**
 * Parse result that preserves invalid input instead of silently substituting zero. `incomplete`
 * covers a pending sign, decimal separator, or unfinished exponent.
 */
export type UiNumberFieldParseResult =
    | { readonly kind: 'empty'; readonly value: null }
    | { readonly kind: 'valid'; readonly value: number }
    | { readonly kind: 'incomplete' | 'invalid'; readonly value: null };

/**
 * Source of a committed numeric change. Programmatic form writes emit no event.
 */
export type UiNumberFieldChangeSource =
    'input' | 'blur' | 'increment' | 'decrement' | 'keyboard' | 'reset';

/**
 * Details of a user change with the model value kept as a number.
 */
export interface UiNumberFieldChangeEvent {
    readonly value: number | null;
    readonly previousValue: number | null;
    readonly source: UiNumberFieldChangeSource;
    readonly event: Event | null;
}
