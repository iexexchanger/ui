/**
 * Physical side of the trigger where the popover opens.
 */
export type UiPopoverPhysicalSide = 'top' | 'right' | 'bottom' | 'left';

/**
 * Preferred placement, including logical start and end for RTL interfaces.
 */
export type UiPopoverSide = UiPopoverPhysicalSide | 'inline-start' | 'inline-end';

/**
 * Alignment relative to the trigger.
 *
 * For `top` and `bottom`, `start` aligns to the left in LTR, `center` aligns to the middle, and
 * `end` aligns to the right. RTL reverses the horizontal edges.
 *
 * For `left` and `right`, `start` aligns to the top, `center` to the middle, and `end` to the
 * bottom.
 */
export type UiPopoverAlign = 'start' | 'center' | 'end';

/**
 * Popover behavior during scrolling.
 *
 * - `reposition` recalculates placement as the page scrolls. Selects and dropdowns can flip above
 *   the trigger when space runs out below and return when space becomes available.
 * - `none` calculates placement once when the popover opens.
 * - `close` dismisses the popover on scroll.
 */
export type UiPopoverScrollStrategy = 'reposition' | 'none' | 'close';
