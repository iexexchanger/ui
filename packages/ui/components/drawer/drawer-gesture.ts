import { drawerDirectionSign, isVerticalDrawer } from './drawer-math';
import type { UiDrawerSwipeDirection } from './drawer.types';

/**
 * Read settings once per gesture at pointer down.
 */
export interface UiDrawerGestureOptions {
    readonly enabled: boolean;
    readonly direction: UiDrawerSwipeDirection;
    readonly expandable: boolean;
}

/**
 * The controller receives displacement toward dismissal and velocity in pixels per millisecond.
 */
export interface UiDrawerGestureCallbacks {
    readonly options: () => UiDrawerGestureOptions;
    readonly start: () => void;
    readonly move: (movement: number) => void;
    readonly release: (movement: number, velocity: number, event: Event, averageVelocity: number) => void;
    readonly cancel: () => void;
}

/**
 * Coordinates of one pointer with the original event timestamp.
 */
interface GesturePosition {
    readonly x: number;
    readonly y: number;
    readonly time: number;
}

/**
 * Transient state between the initial press and the end of one gesture.
 */
interface GestureSession {
    readonly id: number;
    readonly touch: boolean;
    readonly origin: HTMLElement;
    readonly start: GesturePosition;
    readonly direction: UiDrawerSwipeDirection;
    readonly expandable: boolean;
    readonly samples: GesturePosition[];
    claimed: boolean;
    movement: number;
}

const INTERACTIVE_SELECTOR =
    'button,a,input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="button"],[role="slider"],[data-drawer-no-swipe],[data-base-ui-swipe-ignore]';

/**
 * Distinguishes drawer gestures from text selection and native scrolling. Touch Events on iOS
 * allow cancellation of captured gestures only. Mouse and pen use Pointer Events. Movement does
 * not trigger Angular change detection.
 */
export class UiDrawerGesture {
    private readonly documentRef: Document;
    private session: GestureSession | null = null;
    private suppressClick = false;

    /**
     * Registers gesture start handlers and guards against an accidental click after dragging.
     *
     * Track movement only between press and release. An idle open drawer does not handle global
     * mouse movement.
     *
     * @param panel Drawer in which a drag can start.
     * @param callbacks Handlers for capture, movement, release, and cancellation.
     */
    constructor(
        private readonly panel: HTMLElement,
        private readonly callbacks: UiDrawerGestureCallbacks,
    ) {
        this.documentRef = panel.ownerDocument;
        panel.addEventListener('pointerdown', this.pointerDown);
        panel.addEventListener('touchstart', this.touchStart, { passive: true });
        panel.addEventListener('click', this.clickCapture, true);
    }

    /**
     * Removes all listeners, including those of an unfinished gesture on close or destruction.
     *
     * Also remove the initial drawer listeners. After destruction the instance releases the
     * document and cannot report a delayed completion for an earlier gesture.
     */
    destroy(): void {
        this.cancel();
        this.panel.removeEventListener('pointerdown', this.pointerDown);
        this.panel.removeEventListener('touchstart', this.touchStart);
        this.panel.removeEventListener('click', this.clickCapture, true);
    }

    /**
     * `pointercancel` and programmatic state changes always return the drawer to its previous
     * position without dismissing it.
     *
     * Remove temporary listeners first. Report cancellation only for captured movements so a
     * simple press never triggers a return animation.
     */
    cancel(): void {
        const claimed = this.session?.claimed;
        this.clearSession();
        if (claimed) {
            this.callbacks.cancel();
        }
    }

    /**
     * Prevents a native click after dragging from activating an unintended element under the
     * pointer.
     *
     * Preserve keyboard clicks with `detail=0`. Suppress only one click and clear suppression
     * on the next independent pointer press.
     *
     * @param event Native click event during capture.
     */
    private readonly clickCapture = (event: MouseEvent): void => {
        if (this.suppressClick && event.detail > 0) {
            this.suppressClick = false;
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    };

    /**
     * Handle touch separately because the browser may cancel Pointer Events during scrolling.
     *
     * Ignore secondary buttons, nonprimary pointers, and touch input. `touchStart` handles
     * touches.
     *
     * @param event Initial mouse or pen press.
     */
    private readonly pointerDown = (event: PointerEvent): void => {
        if (event.pointerType === 'touch' || event.button !== 0 || event.isPrimary === false) {
            return;
        }
        this.begin(event.pointerId, false, event.target, {
            x: event.clientX,
            y: event.clientY,
            time: event.timeStamp,
        });
    };

    /**
     * Leave multitouch to the browser for page zoom and system gestures.
     *
     * A second finger cancels a pending gesture without closing the drawer.
     *
     * @param event Touch start event with the current list of contacts.
     */
    private readonly touchStart = (event: TouchEvent): void => {
        if (event.touches.length !== 1) {
            this.cancel();
            return;
        }
        const touch = event.touches[0];
        if (touch) {
            this.begin(touch.identifier, true, event.target, {
                x: touch.clientX,
                y: touch.clientY,
                time: event.timeStamp,
            });
        }
    };

    /**
     * Records the starting point without disabling scrolling or capturing the pointer
     * prematurely.
     *
     * Preserve native behavior for interactive fields, buttons, and selected text. Let mouse
     * and pen users select text in Content. Allow touch gestures there unless the subsequent
     * check delegates to scrolling. Check SVG targets through their HTML parent to avoid an
     * invalid cast.
     *
     * @param id Tracked pointer or touch identifier.
     * @param touch Whether the gesture uses Touch Events.
     * @param target Element that received the initial press.
     * @param position Initial coordinates and event time.
     */
    private begin(id: number, touch: boolean, target: EventTarget | null, position: GesturePosition): void {
        this.suppressClick = false;
        if (this.session) {
            return;
        }
        const view = this.documentRef.defaultView;
        const options = this.callbacks.options();
        if (!view || !options.enabled || !(target instanceof view.Element)) {
            return;
        }
        const origin = target instanceof view.HTMLElement ? target : target.parentElement;
        if (!origin || !this.panel.contains(origin) || origin.closest(INTERACTIVE_SELECTOR)) {
            return;
        }
        if (!touch && origin.closest('[data-base-ui-drawer-content]')) {
            return;
        }
        const selection = this.documentRef.getSelection();
        if (selection && !selection.isCollapsed && this.panel.contains(selection.anchorNode)) {
            return;
        }
        this.session = {
            id,
            touch,
            origin,
            start: position,
            direction: options.direction,
            expandable: options.expandable,
            samples: [position],
            claimed: false,
            movement: 0,
        };
        this.documentRef.addEventListener('pointermove', this.pointerMove, { passive: false });
        this.documentRef.addEventListener('pointerup', this.pointerUp);
        this.documentRef.addEventListener('pointercancel', this.pointerCancel);
        this.documentRef.addEventListener('touchmove', this.touchMove, { passive: false });
        this.documentRef.addEventListener('touchend', this.touchEnd);
        this.documentRef.addEventListener('touchcancel', this.touchCancel);
    }

    /**
     * Mouse, pen, and touch share the direction calculation.
     *
     * Ignore other pointers and mouse events during an active touch session.
     *
     * @param event Movement coordinates for the tracked pointer.
     */
    private readonly pointerMove = (event: PointerEvent): void => {
        if (!this.session || this.session.touch || event.pointerId !== this.session.id) {
            return;
        }
        this.move({ x: event.clientX, y: event.clientY, time: event.timeStamp }, event);
    };

    /**
     * Once native scrolling takes over, the drawer leaves the rest of the gesture to the
     * browser.
     *
     * A noncancelable event or multiple touches release control to the browser.
     *
     * @param event Touch movement event. Only the registered identifier is tracked.
     */
    private readonly touchMove = (event: TouchEvent): void => {
        if (!this.session?.touch) {
            return;
        }
        if (event.touches.length !== 1 || !event.cancelable) {
            this.cancel();
            return;
        }
        const touch = Array.from(event.touches).find((item) => item.identifier === this.session?.id);
        if (touch) {
            this.move({ x: touch.clientX, y: touch.clientY, time: event.timeStamp }, event);
        }
    };

    /**
     * Locks the gesture axis once and yields to native scrolling when the content can still
     * scroll.
     *
     * A movement threshold distinguishes swipes from pointer jitter. After choosing an axis,
     * keep a short position history to compute release velocity.
     *
     * @param position Current movement coordinates and timestamp.
     * @param event Original cancelable event. Call `preventDefault` only after capture.
     */
    private move(position: GesturePosition, event: Event): void {
        const session = this.session;
        if (!session) {
            return;
        }
        const vertical = isVerticalDrawer(session.direction);
        const axis = vertical ? position.y - session.start.y : position.x - session.start.x;
        const cross = vertical ? position.x - session.start.x : position.y - session.start.y;
        if (!session.claimed) {
            if (Math.abs(cross) > Math.abs(axis) + 2 && Math.abs(cross) >= 6) {
                this.clearSession();
                return;
            }
            if (Math.abs(axis) < 6) {
                return;
            }
            const selection = this.documentRef.getSelection();
            if (
                session.touch &&
                selection &&
                !selection.isCollapsed &&
                this.panel.contains(selection.anchorNode)
            ) {
                // A long press may select text after `touchstart`. Let subsequent movement
                // adjust the selection.
                this.clearSession();
                return;
            }
            if (this.canScroll(session, axis, vertical)) {
                this.clearSession();
                return;
            }
            session.claimed = true;
            this.callbacks.start();
        }
        event.preventDefault();
        session.movement = axis * drawerDirectionSign(session.direction);
        session.samples.push(position);
        while (session.samples.length > 2 && (session.samples[0]?.time ?? 0) < position.time - 80) {
            session.samples.shift();
        }
        this.callbacks.move(session.movement);
    }

    /**
     * Checks the scroll container chain only on the first significant movement.
     *
     * The handle always controls the drawer. For content, consider the axis, scroll boundary,
     * and whether the drawer can expand from an intermediate snap point.
     *
     * @param session Active session including the original press target.
     * @param axis Pointer displacement along the chosen axis in pixels.
     * @param vertical Whether the axis is vertical.
     * @returns `true` to let the content scroll natively.
     */
    private canScroll(session: GestureSession, axis: number, vertical: boolean): boolean {
        if (session.origin.closest('[data-slot="drawer-swipe-handle"],[data-ui-drawer-drag-handle]')) {
            return false;
        }
        const view = this.documentRef.defaultView;
        for (
            let element: HTMLElement | null = session.origin;
            element && element !== this.panel;
            element = element.parentElement
        ) {
            const style = view?.getComputedStyle(element);
            const overflow = vertical ? style?.overflowY : style?.overflowX;
            if (overflow !== 'auto' && overflow !== 'scroll') {
                continue;
            }
            const maximum = vertical
                ? element.scrollHeight - element.clientHeight
                : element.scrollWidth - element.clientWidth;
            if (maximum <= 1) {
                continue;
            }
            const offset = vertical ? element.scrollTop : Math.abs(element.scrollLeft);
            // Expand a collapsed drawer upward first if the content is at its scroll origin.
            if (
                session.expandable &&
                vertical &&
                axis * drawerDirectionSign(session.direction) < 0 &&
                offset <= 1
            ) {
                return false;
            }
            if (axis > 0 ? offset > 1 : offset < maximum - 1) {
                return true;
            }
        }
        return false;
    }

    /**
     * Ends only the active pointer's session. Lifting a different finger leaves the drawer
     * unchanged.
     *
     * A short press without capture emits no swipe release event.
     *
     * @param event Mouse or pen release event.
     */
    private readonly pointerUp = (event: PointerEvent): void => {
        if (this.session && !this.session.touch && this.session.id === event.pointerId) {
            this.finish(event);
        }
    };

    /**
     * System cancellation does not imply a request to close the drawer.
     *
     * Check the pointer ID so canceling another pointer cannot reset the active gesture.
     *
     * @param event System interruption of Pointer Events.
     */
    private readonly pointerCancel = (event: PointerEvent): void => {
        if (this.session && !this.session.touch && this.session.id === event.pointerId) {
            this.cancel();
        }
    };

    /**
     * Ends the gesture when the tracked finger lifts.
     *
     * Changes to the remaining touches do not end the tracked session.
     *
     * @param event Event listing the touches that ended.
     */
    private readonly touchEnd = (event: TouchEvent): void => {
        if (
            this.session?.touch &&
            Array.from(event.changedTouches).some((touch) => touch.identifier === this.session?.id)
        ) {
            this.finish(event);
        }
    };

    /**
     * A system interruption returns the drawer to the current snap point.
     *
     * Shared session cleanup removes movement listeners and avoids calculating a spurious
     * dismissal velocity after interruption.
     */
    private readonly touchCancel = (): void => {
        this.cancel();
    };

    /**
     * Use the final segment for velocity. Holding still before release cancels momentum.
     *
     * Use recent samples for velocity. Pass the overall average separately so snap point
     * selection can ignore a small reversal at release and preserve the main direction. Remove
     * listeners before the external callback, which may destroy the drawer synchronously.
     *
     * @param event Release event with the completion timestamp.
     */
    private finish(event: Event): void {
        const session = this.session;
        this.clearSession();
        if (!session?.claimed) {
            return;
        }
        this.suppressClick = true;
        const first = session.samples[0];
        const last = session.samples.at(-1);
        let velocity = 0;
        if (first && last && event.timeStamp - last.time < 100 && last.time > first.time) {
            const delta = isVerticalDrawer(session.direction) ? last.y - first.y : last.x - first.x;
            velocity = (delta * drawerDirectionSign(session.direction)) / (last.time - first.time);
        }
        const duration = event.timeStamp - session.start.time;
        const averageVelocity = duration > 0 ? session.movement / Math.max(50, duration) : 0;
        this.callbacks.release(session.movement, velocity, event, averageVelocity);
    }

    /**
     * Removes temporary listeners immediately, without waiting for a timer or another event.
     *
     * The caller chooses whether to report release or cancellation after cleanup. This prevents
     * duplicate completion if the callback removes the component.
     */
    private clearSession(): void {
        this.session = null;
        this.documentRef.removeEventListener('pointermove', this.pointerMove);
        this.documentRef.removeEventListener('pointerup', this.pointerUp);
        this.documentRef.removeEventListener('pointercancel', this.pointerCancel);
        this.documentRef.removeEventListener('touchmove', this.touchMove);
        this.documentRef.removeEventListener('touchend', this.touchEnd);
        this.documentRef.removeEventListener('touchcancel', this.touchCancel);
    }
}
