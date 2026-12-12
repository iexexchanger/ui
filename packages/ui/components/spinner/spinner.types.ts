/**
 * Indicator size. Both default and the compatible sm size are 16 px. The md size retains its
 * original 20 px. Other sizes range from 12 to 40 px.
 */
export type UiSpinnerSize = 'default' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

/**
 * Semantic indicator color. Use current to inherit the surrounding text color.
 */
export type UiSpinnerTone = 'current' | 'primary' | 'accent' | 'muted' | 'destructive';

/**
 * The default circle variant spins an icon. Dots, bars, and pulse remain available for
 * indeterminate loading. Determinate progress always uses a ring.
 */
export type UiSpinnerVariant = 'circle' | 'dots' | 'bars' | 'pulse';

/**
 * Label placement. The right setting places the label at the inline end, which is on the left in
 * RTL layouts. The overlay setting places progress over the ring and works best at xl or 2xl.
 */
export type UiSpinnerLabelPosition = 'right' | 'bottom' | 'overlay';

/**
 * Loading state for indeterminate, measurable, or completed progress.
 */
export type UiSpinnerState = 'indeterminate' | 'loading' | 'complete';

/**
 * Immutable formatter context. The percentage is already clamped to 0–100 and max is positive. A
 * direct percentage may leave value unset.
 */
export interface UiSpinnerValueFormatterContext {
    readonly value: number | null;
    readonly max: number;
    readonly percent: number;
}

/**
 * Returns custom progress text for the visible label and `aria-valuetext`.
 */
export type UiSpinnerValueFormatter = (context: UiSpinnerValueFormatterContext) => string;
