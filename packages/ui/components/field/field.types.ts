/**
 * Field orientation.
 */
export type UiFieldOrientation = 'vertical' | 'horizontal' | 'responsive';

/**
 * Legend style.
 */
export type UiFieldLegendVariant = 'legend' | 'label';

/**
 * Structured field error.
 */
export interface UiFieldErrorObject {
    /**
     * Error message text.
     */
    message?: string | null;
}

/**
 * Supported field error format.
 */
export type UiFieldErrorLike =
    | string
    | UiFieldErrorObject
    | null
    | undefined;
