/**
 * Rating size.
 */
export type UiRatingSize =
    | 'sm'
    | 'default'
    | 'lg'
    | 'xl';

/**
 * Color mode. `default` uses the primary color for all active stars. `value` derives the color from
 * the selected rating.
 */
export type UiRatingToneMode =
    | 'default'
    | 'value';

/**
 * Tone for active stars.
 */
export type UiRatingTone =
    | 'primary'
    | 'danger'
    | 'warning';

/**
 * Template context for custom rating icons.
 */
export interface UiRatingIconContext {
    /**
     * Value of the current star.
     */
    readonly $implicit: number;

    /**
     * Value of the current star.
     */
    readonly value: number;

    /**
     * Whether the star appears active.
     */
    readonly active: boolean;

    /**
     * Whether the rating is disabled.
     */
    readonly disabled: boolean;

    /**
     * Whether the rating is read-only.
     */
    readonly readonly: boolean;
}
