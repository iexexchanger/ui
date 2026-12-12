/**
 * Drawer geometry. `inset` leaves margins and `default` sits flush with the viewport edges.
 */
export type UiDrawerVariant = 'inset' | 'default';

/**
 * Legacy drawer side retained for existing templates.
 */
export type UiDrawerDirection = 'top' | 'right' | 'bottom' | 'left';

/**
 * Dismissal direction. `down` closes a bottom drawer and `up` closes a top drawer.
 */
export type UiDrawerSwipeDirection = 'up' | 'right' | 'down' | 'left';

/**
 * Modal, nonmodal, or keyboard focus trapping only.
 */
export type UiDrawerModal = boolean | 'trap-focus';

/**
 * Fraction of viewport height, pixel count, or explicit length in `px` or `rem`.
 */
export type UiDrawerSnapPoint = number | `${number}px` | `${number}rem`;

/**
 * Preserves legacy scroll settings. The new `scrollable` option works independently.
 */
export type UiDrawerScrollMode = 'viewport' | 'content';

/**
 * Focus target specified as an element, a function, `true` for the first focusable element, or
 * `false` to disable focus.
 */
export type UiDrawerFocusTarget = boolean | HTMLElement | (() => HTMLElement | null);

/**
 * Reason supplied to the handler before the drawer opens or closes.
 */
export type UiDrawerChangeReason =
    | 'trigger-press'
    | 'close-press'
    | 'outside-press'
    | 'escape-key'
    | 'focus-out'
    | 'swipe'
    | 'imperative-action';

/**
 * Snap position after converting units to pixels.
 */
export interface UiDrawerResolvedSnapPoint {
    readonly value: UiDrawerSnapPoint;
    readonly height: number;
    readonly offset: number;
}

/**
 * Cancelable change event. Calling `cancel()` preserves the current drawer state.
 *
 * Each instance represents one change request. Callers decide synchronously before the model
 * updates. The original DOM event remains available separately.
 */
export class UiDrawerChangeEvent<T> {
    isCanceled = false;
    keepMounted = false;

    /**
     * Records the proposed value, action reason, and original user event.
     *
     * Context fields are read-only. Explicit methods control cancellation.
     *
     * @param value Proposed model value.
     * @param reason Reason for the state change.
     * @param event Original DOM event, or `null` for a programmatic action.
     * @param trigger Element associated with the current opening.
     */
    constructor(
        readonly value: T,
        readonly reason: UiDrawerChangeReason,
        readonly event: Event | null = null,
        readonly trigger: HTMLElement | null = null,
    ) {}

    /**
     * Cancels the change, for example when there are unsaved edits.
     *
     * Cancellation applies only to the pending model update. It leaves an open drawer in place
     * and does not automatically cancel the DOM event.
     */
    cancel(): void {
        this.isCanceled = true;
    }

    /**
     * Keeps the closed drawer mounted until an explicit `drawer.unmount()`.
     *
     * The drawer stays hidden and noninteractive. Call `unmount` on the root after the custom
     * transition finishes.
     */
    preventUnmountOnClose(): void {
        this.keepMounted = true;
    }
}
