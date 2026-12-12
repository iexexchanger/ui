/**
 * Scrollbar visibility mode.
 *
 * `hover` shows the bars on hover, scroll, or drag. `scroll` shows them only during scrolling
 * or dragging. Both `always` and `auto` show the bars whenever content overflows.
 */
export type UiScrollAreaType = 'hover' | 'scroll' | 'always' | 'auto';

/**
 * Scrollbar orientation.
 */
export type UiScrollAreaOrientation = 'vertical' | 'horizontal';

/**
 * Layout direction.
 */
export type UiScrollAreaDirection = 'ltr' | 'rtl';

/**
 * Visibility state of the scrollbar and thumb.
 */
export type UiScrollAreaVisibilityState = 'visible' | 'hidden';

/**
 * Viewport measurements.
 */
export interface UiScrollAreaMetrics {
    readonly clientWidth: number;
    readonly clientHeight: number;
    readonly scrollWidth: number;
    readonly scrollHeight: number;
    readonly scrollLeft: number;
    readonly scrollTop: number;
}
