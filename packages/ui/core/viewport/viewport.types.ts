/**
 * Supported viewport breakpoint names.
 */
export type UiViewportBreakpoint =
    | 'xs'
    | 'sm'
    | 'md'
    | 'lg'
    | 'xl'
    | '2xl';

/**
 * Dimensions of the viewport.
 */
export type UiViewportSize = {
    /**
     * Width in CSS pixels.
     */
    readonly width: number;

    /**
     * Height in CSS pixels.
     */
    readonly height: number;
};
