/**
 * Value of a segmented control.
 *
 * Supports `string`, `number`, and `boolean`.
 *
 * Use a boolean for choices such as enabling or disabling verification.
 */
export type UiSegmentedControlValue = string | number | boolean;

/**
 * One option in a segmented control.
 */
export interface UiSegmentedControlOption {
    /**
     * Option value.
     */
    readonly value: UiSegmentedControlValue;

    /**
     * Visible label.
     */
    readonly label: string;

    /**
     * Tooltip beside the label.
     *
     * Omit the tooltip to hide its icon.
     */
    readonly tooltip?: string | null;

    /**
     * Disables this option independently of the others.
     */
    readonly disabled?: boolean;
}
