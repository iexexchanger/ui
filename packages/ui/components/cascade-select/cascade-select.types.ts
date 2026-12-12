/**
 * Primitive option value suitable for forms, signals, query parameters, and API payloads.
 */
export type UiCascadeSelectValue = string | number;

/**
 * Child option on the second level.
 */
export interface UiCascadeSelectChild {
    /**
     * Option label.
     */
    readonly label: string;

    /**
     * Final selection stored in `value`.
     */
    readonly value: UiCascadeSelectValue;

    /**
     * Optional short code displayed to the right of the label, such as `BTC`, `DXB`, or `USD`.
     */
    readonly code?: string | null;

    /**
     * Disables the option.
     */
    readonly disabled?: boolean;
}

/**
 * Parent option on the first level.
 */
export interface UiCascadeSelectItem {
    /**
     * Parent label.
     */
    readonly label: string;

    /**
     * Parent value used to open the second level. Only the child's value becomes the final
     * selection.
     */
    readonly value: UiCascadeSelectValue;

    /**
     * Disables the parent option.
     */
    readonly disabled?: boolean;

    /**
     * Child options on the second level.
     */
    readonly children: ReadonlyArray<UiCascadeSelectChild>;
}

/**
 * Full details of the selected option.
 */
export interface UiCascadeSelectSelection {
    /**
     * Parent option on the first level.
     */
    readonly parent: UiCascadeSelectItem;

    /**
     * Selected child on the second level.
     */
    readonly child: UiCascadeSelectChild;
}
