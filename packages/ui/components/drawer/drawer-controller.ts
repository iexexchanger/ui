import type { UiHostState } from '../../core/behavior/host';
import {
    acquireBodyScrollLock,
    registerUiLayer,
    uiLayerContainsNode,
    uiLayerOwnsEvent,
} from '../../core/overlay';
import {
    drawerTabStops,
    drawerTransitionDuration,
    isDrawerToasterTarget,
    isolateDrawerBackground,
    registerDrawerIsolationBranch,
    resolveDrawerFocus,
} from './drawer-dom';
import { UiDrawerGesture } from './drawer-gesture';
import {
    chooseDrawerSnapPoint,
    clampDrawerValue,
    dampDrawerMovement,
    drawerDirectionSign,
    drawerReleaseStrength,
    drawerSnapHeight,
    isVerticalDrawer,
    nearestDrawerSnapPoint,
    resolveDrawerSnapPoints,
} from './drawer-math';
import type {
    UiDrawerChangeReason,
    UiDrawerFocusTarget,
    UiDrawerModal,
    UiDrawerResolvedSnapPoint,
    UiDrawerSnapPoint,
    UiDrawerSwipeDirection,
    UiDrawerVariant,
} from './drawer.types';

/**
 * Immutable snapshot of public settings for one controller update.
 */
export interface UiDrawerControllerOptions {
    readonly hostState?: UiHostState | undefined;
    readonly open: boolean;
    readonly direction: UiDrawerSwipeDirection;
    readonly variant: UiDrawerVariant;
    readonly modal: UiDrawerModal;
    readonly pointerDismissal: boolean;
    readonly escapeDismissal: boolean;
    readonly lockScroll: boolean;
    readonly swipe: boolean;
    readonly closeThreshold: number;
    readonly snapPoints: readonly UiDrawerSnapPoint[];
    readonly snapPoint: UiDrawerSnapPoint | null;
    readonly sequential: boolean;
    readonly initialFocus: UiDrawerFocusTarget | undefined;
    readonly finalFocus: UiDrawerFocusTarget | undefined;
    readonly trigger: HTMLElement | null;
    readonly restoreFocus: boolean;
    readonly keepMounted: boolean;
}

/**
 * Connects the DOM controller to the Angular root's typed events.
 */
export interface UiDrawerControllerCallbacks {
    readonly close: (reason: UiDrawerChangeReason, event: Event) => boolean;
    readonly prepareSnap: (value: UiDrawerSnapPoint | null, event: Event) => (() => void) | null;
    readonly complete: (open: boolean) => void;
    readonly unmount: () => void;
    readonly shouldKeepMounted?: () => boolean;
    readonly ancestorClosed?: () => void;
}

/**
 * References belong to one portal instance and require no further lookups during a swipe.
 */
export interface UiDrawerElements {
    readonly host: HTMLElement;
    readonly viewport: HTMLElement;
    readonly popup: HTMLElement;
    readonly content: HTMLElement;
    readonly backdrop: HTMLElement | null;
}

/**
 * Manages drawer presence, transitions, focus, snap points, and nesting. Writes gesture updates
 * to CSS at most once per frame. Angular receives only committed `open` and `snapPoint` changes
 * and transition completion.
 */
export class UiDrawerController {
    private readonly view: Window & typeof globalThis;
    private readonly documentRef: Document;
    private readonly gesture: UiDrawerGesture;
    private readonly children = new Set<UiDrawerController>();
    private phase: 'closed' | 'opening' | 'open' | 'closing' = 'closed';
    private frame: number | null = null;
    private completionTimer: number | null = null;
    private dragFrame: number | null = null;
    private releaseLayer: (() => void) | null = null;
    private releaseIsolation: (() => void) | null = null;
    private releaseIsolationBranch: (() => void) | null = null;
    private releaseScroll: (() => void) | null = null;
    private resizeObserver: ResizeObserver | null = null;
    private previousFocus: HTMLElement | null = null;
    private popupHeight = 0;
    private popupWidth = 0;
    private needsNaturalHeight = false;
    private snapOffset = 0;
    private movement = 0;
    private swipeProgress = 0;
    private swiping = false;
    private destroyed = false;
    private resolvedPoints: readonly UiDrawerResolvedSnapPoint[] = [];

    /**
     * Creates a controller for one mounted portal.
     *
     * The instance owns gesture listeners and attaches document listeners only while visible.
     *
     * @param elements Validated references to portal elements.
     * @param options Initial settings snapshot.
     * @param callbacks Cancelable actions and notifications from the Angular component.
     * @param parent Controller of the logical parent drawer, if present.
     * @throws If the popup belongs to a document with no associated window.
     */
    constructor(
        private readonly elements: UiDrawerElements,
        private options: UiDrawerControllerOptions,
        private readonly callbacks: UiDrawerControllerCallbacks,
        private readonly parent: UiDrawerController | null = null,
    ) {
        const view = elements.popup.ownerDocument.defaultView;
        if (!view) {
            throw new Error('The drawer needs a browser window to handle gestures.');
        }
        this.view = view;
        this.documentRef = elements.popup.ownerDocument;
        this.gesture = new UiDrawerGesture(elements.popup, {
            options: () => ({
                enabled:
                    this.phase === 'open' &&
                    this.options.open &&
                    this.options.swipe &&
                    this.children.size === 0,
                direction: this.options.direction,
                expandable: this.snapOffset > 1,
            }),
            start: () => this.startSwipe(),
            move: (movement) => this.moveSwipe(movement),
            release: (movement, velocity, event, averageVelocity) =>
                this.releaseSwipe(movement, velocity, event, averageVelocity),
            cancel: () => this.settleSwipe(),
        });
        elements.popup.addEventListener('transitionend', this.transitionEnd);
        this.update(options);
    }

    /**
     * Applies the latest settings without recreating the portal.
     *
     * Changing direction cancels the active gesture. Opening and closing pass through
     * transition states. A retained closed portal accepts neither focus nor pointer input.
     *
     * @param options Current settings after Angular renders.
     */
    update(options: UiDrawerControllerOptions): void {
        if (this.destroyed) {
            return;
        }
        const directionChanged = options.direction !== this.options.direction;
        const previousVariant = this.options.variant;
        this.options = options;
        this.needsNaturalHeight ||= directionChanged || options.variant !== previousVariant;
        if (directionChanged || !options.swipe) {
            this.gesture.cancel();
            this.resetMovement();
        }
        const { popup, viewport } = this.elements;
        popup.dataset['swipeDirection'] = options.direction;
        popup.dataset['variant'] = options.variant;
        popup.dataset['swipeAxis'] = isVerticalDrawer(options.direction) ? 'y' : 'x';
        popup.toggleAttribute(
            'data-snap-points',
            isVerticalDrawer(options.direction) && options.snapPoints.length > 0,
        );
        this.elements.backdrop?.toggleAttribute('data-snap-points', popup.hasAttribute('data-snap-points'));
        viewport.dataset['modal'] = String(options.modal);
        if (this.elements.backdrop) {
            this.elements.backdrop.hidden =
                this.parent !== null || options.modal !== true || (!options.open && this.phase === 'closed');
        }
        if (options.open && (this.phase === 'closed' || this.phase === 'closing')) {
            this.open();
        } else if (!options.open && (this.phase === 'open' || this.phase === 'opening')) {
            this.close();
        }
        if (this.phase !== 'closed') {
            this.syncModal();
            this.measure();
        } else {
            viewport.hidden = true;
            popup.setAttribute('data-closed', '');
            popup.inert = true;
            popup.setAttribute('aria-hidden', 'true');
        }
    }

    /**
     * Ends the controller lifecycle and releases its resources.
     *
     * Cancels frames, timers, gestures, and global listeners before releasing modal locks. Safe
     * to repeat after a normal close.
     */
    destroy(): void {
        if (this.destroyed) {
            return;
        }
        this.destroyed = true;
        for (const child of this.children) {
            child.callbacks.ancestorClosed?.();
            child.destroy();
            child.callbacks.unmount();
        }
        this.cancelTransition();
        this.gesture.destroy();
        this.cancelDragFrame();
        this.deactivate();
        this.elements.popup.removeEventListener('transitionend', this.transitionEnd);
        this.parent?.removeChild(this);
    }

    /**
     * Removes closed content retained at the caller's request.
     *
     * Call after a custom animation finishes when using `preventUnmountOnClose()`. An open
     * drawer stays mounted. A pending close finishes before removal.
     */
    unmount(): void {
        if (this.options.open) {
            return;
        }
        this.cancelTransition();
        this.finishClose();
        this.callbacks.unmount();
    }

    /**
     * Starts opening or reverses an unfinished close.
     *
     * On first open, commit the initial transform for one frame before removing it. Reopening
     * uses the current visual position and cancels the old removal timer. Apply initial focus
     * only if focus is still outside. The user may already have focused the drawer or a child
     * portal before the second frame.
     */
    private open(): void {
        const newlyMounted = this.phase === 'closed';
        this.cancelTransition();
        this.phase = 'opening';
        const { popup, viewport, backdrop } = this.elements;
        viewport.hidden = false;
        if (backdrop) {
            backdrop.hidden = this.parent !== null || this.options.modal !== true;
        }
        popup.removeAttribute('data-closed');
        popup.removeAttribute('data-ending-style');
        popup.removeAttribute('aria-hidden');
        popup.inert = false;
        popup.setAttribute('data-open', '');
        this.elements.backdrop?.removeAttribute('data-ending-style');
        if (newlyMounted) {
            this.previousFocus =
                this.documentRef.activeElement instanceof this.view.HTMLElement
                    ? this.documentRef.activeElement
                    : null;
            popup.setAttribute('data-starting-style', '');
            this.elements.backdrop?.setAttribute('data-starting-style', '');
            this.activate();
            this.measure();
            this.parent?.addChild(this);
        }
        this.frame = this.view.requestAnimationFrame(() => {
            this.frame = this.view.requestAnimationFrame(() => {
                this.frame = null;
                if (this.destroyed || !this.options.open) {
                    return;
                }
                popup.removeAttribute('data-starting-style');
                this.elements.backdrop?.removeAttribute('data-starting-style');
                this.scheduleCompletion();
                if (newlyMounted && !uiLayerContainsNode(popup, this.documentRef.activeElement)) {
                    resolveDrawerFocus(this.options.initialFocus, popup, popup)?.focus({
                        preventScroll: true,
                    });
                }
            });
        });
    }

    /**
     * Starts the exit transition from the drawer's current position.
     *
     * Apply the latest gesture offset before the final transform to prevent a jump on release.
     * Restore the parent's geometry as the child closes.
     */
    private close(): void {
        this.cancelTransition();
        this.flushSwipe();
        this.phase = 'closing';
        for (const child of this.children) {
            if (child.options.open) {
                child.callbacks.ancestorClosed?.();
                child.options = { ...child.options, open: false };
                child.close();
            }
        }
        this.elements.popup.removeAttribute('data-open');
        this.elements.popup.removeAttribute('data-starting-style');
        this.elements.popup.setAttribute('data-ending-style', '');
        this.elements.backdrop?.removeAttribute('data-starting-style');
        this.elements.backdrop?.setAttribute('data-ending-style', '');
        this.setSwiping(false);
        this.syncStack();
        this.gesture.cancel();
        this.scheduleCompletion();
    }

    /**
     * Attaches document listeners, measures the viewport, and observes size changes.
     *
     * Only visible or closing drawers need these subscriptions. The shared layer stack assigns
     * keyboard events when menus or dialogs are nested.
     */
    private activate(): void {
        this.releaseLayer ??= registerUiLayer(this.elements.popup);
        this.releaseIsolationBranch ??= registerDrawerIsolationBranch(this.elements.host);
        this.syncModal();
        this.documentRef.addEventListener('keydown', this.keydown);
        this.documentRef.addEventListener('pointerdown', this.outsidePointer);
        this.documentRef.addEventListener('focusin', this.focusIn);
        this.view.addEventListener('resize', this.measure);
        this.view.visualViewport?.addEventListener('resize', this.measure);
        this.view.visualViewport?.addEventListener('scroll', this.measure);
        if (this.view.ResizeObserver) {
            this.resizeObserver = new this.view.ResizeObserver(this.measure);
            this.resizeObserver.observe(this.elements.popup);
        }
    }

    /**
     * Removes all subscriptions active while the drawer was visible.
     *
     * Run each cleanup once and clear its reference. Shared lock counts keep one drawer from
     * unlocking the background while another layer is open.
     */
    private deactivate(): void {
        this.documentRef.removeEventListener('keydown', this.keydown);
        this.documentRef.removeEventListener('pointerdown', this.outsidePointer);
        this.documentRef.removeEventListener('focusin', this.focusIn);
        this.view.removeEventListener('resize', this.measure);
        this.view.visualViewport?.removeEventListener('resize', this.measure);
        this.view.visualViewport?.removeEventListener('scroll', this.measure);
        this.resizeObserver?.disconnect();
        this.resizeObserver = null;
        this.releaseLayer?.();
        this.releaseLayer = null;
        this.releaseIsolation?.();
        this.releaseIsolation = null;
        this.releaseIsolationBranch?.();
        this.releaseIsolationBranch = null;
        this.releaseScroll?.();
        this.releaseScroll = null;
    }

    /**
     * Coordinates background and scroll locks with the modal setting.
     *
     * Only `modal=true` isolates the background. `trap-focus` keeps keyboard focus inside while
     * allowing page scrolling and outside clicks.
     */
    private syncModal(): void {
        if (this.options.modal === true) {
            this.releaseIsolation ??= isolateDrawerBackground(this.elements.host);
            if (this.options.lockScroll) {
                this.releaseScroll ??= acquireBodyScrollLock(this.documentRef);
            } else {
                this.releaseScroll?.();
                this.releaseScroll = null;
            }
        } else {
            this.releaseIsolation?.();
            this.releaseIsolation = null;
            this.releaseScroll?.();
            this.releaseScroll = null;
        }
    }

    /**
     * Measures the available viewport and the drawer's intrinsic size independently of
     * transforms.
     *
     * VisualViewport already accounts for the mobile keyboard. Retain the parent's own height
     * while a child is open to avoid cumulative sizing errors. Clear the cached height when
     * switching sides because bottom and side drawers have different natural dimensions even
     * with identical children.
     */
    private readonly measure = (): void => {
        if (this.destroyed || this.phase === 'closed') {
            return;
        }
        const { popup } = this.elements;
        const viewport = this.view.visualViewport;
        const layoutHeight = this.documentRef.documentElement.clientHeight || this.view.innerHeight;
        const available = viewport?.scale === 1 ? viewport.height : layoutHeight;
        const hostHeight = this.options.hostState?.height ?? Infinity;
        const keyboard = this.options.hostState?.keyboard ?? 0;
        const viewportHeight = Math.min(available, hostHeight > 0 ? hostHeight : Infinity);
        const keyboardInset = Math.max(
            viewport?.scale === 1 ? Math.max(0, layoutHeight - viewport.height - viewport.offsetTop) : 0,
            Number.isFinite(keyboard) ? keyboard : 0,
        );
        this.elements.viewport.style.height = `${viewportHeight}px`;
        this.elements.viewport.style.top = `${viewport?.scale === 1 ? viewport.offsetTop : 0}px`;
        popup.style.setProperty('--drawer-viewport-height', `${viewportHeight}px`);
        popup.style.setProperty('--drawer-keyboard-inset', `${keyboardInset}px`);
        if (this.needsNaturalHeight) {
            // With `interpolate-size`, measuring during a transition would return the old
            // height. Disable transitions only for this synchronous measurement when switching
            // sides.
            const previousTransition = popup.style.transitionProperty;
            popup.style.transitionProperty = 'none';
            popup.style.removeProperty('--drawer-height');
            popup.removeAttribute('data-nested-drawer-open');
            this.popupHeight = popup.offsetHeight;
            popup.style.transitionProperty = previousTransition;
            this.needsNaturalHeight = false;
        } else if (this.children.size === 0 && this.phase !== 'closing') {
            this.popupHeight = popup.offsetHeight;
        }
        this.popupWidth = popup.offsetWidth;
        const fontSize =
            Number.parseFloat(this.view.getComputedStyle(this.documentRef.documentElement).fontSize) || 16;
        this.resolvedPoints = isVerticalDrawer(this.options.direction)
            ? resolveDrawerSnapPoints(this.options.snapPoints, viewportHeight, this.popupHeight, fontSize)
            : [];
        if (this.phase !== 'closing' && !this.swiping) {
            const current = this.resolvedPoints.find((point) =>
                Object.is(point.value, this.options.snapPoint),
            );
            const height =
                this.options.snapPoint === null
                    ? null
                    : drawerSnapHeight(this.options.snapPoint, viewportHeight, fontSize);
            const resolved =
                current ??
                (height === null
                    ? undefined
                    : nearestDrawerSnapPoint(this.resolvedPoints, this.popupHeight - height));
            this.snapOffset = resolved?.offset ?? 0;
            popup.style.setProperty(
                '--drawer-snap-point-offset',
                `${this.snapOffset * drawerDirectionSign(this.options.direction)}px`,
            );
            popup.toggleAttribute(
                'data-expanded',
                this.resolvedPoints.length > 0 && this.options.snapPoint === 1,
            );
        }
        this.syncStack();
    };

    /**
     * Handles Escape and Tab boundaries only in the top layer.
     *
     * Leave ordinary tabbing to the browser. With no focusable children, keep focus on the
     * drawer itself. Respect canceled events and native Escape behavior during IME composition.
     * The global Toaster handles its own shortcuts and Tab navigation.
     *
     * @param event Original document keyboard event.
     */
    private readonly keydown = (event: KeyboardEvent): void => {
        if (
            !this.options.open ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            isDrawerToasterTarget(event.target, this.documentRef) ||
            !uiLayerOwnsEvent(event, this.elements.popup)
        ) {
            return;
        }
        if (event.key === 'Escape' && this.options.escapeDismissal) {
            event.preventDefault();
            this.callbacks.close('escape-key', event);
        } else if (event.key === 'Tab' && this.options.modal !== false) {
            const stops = drawerTabStops(this.elements.popup);
            const active = this.documentRef.activeElement;
            const edge = event.shiftKey ? stops[0] : stops.at(-1);
            if (
                !stops.length ||
                active === edge ||
                !this.elements.popup.contains(active) ||
                (active === this.elements.popup && event.shiftKey)
            ) {
                event.preventDefault();
                (event.shiftKey ? stops.at(-1) : stops[0])?.focus({ preventScroll: true });
                if (!stops.length) {
                    this.elements.popup.focus({ preventScroll: true });
                }
            }
        }
    };

    /**
     * Requests dismissal on a primary pointer press outside the drawer.
     *
     * Exclude the trigger, current popup, and global notifications. The shared layer stack
     * gives nested portals priority over their parents.
     *
     * @param event Pointer press event.
     */
    private readonly outsidePointer = (event: PointerEvent): void => {
        if (
            !this.options.open ||
            !this.options.pointerDismissal ||
            event.defaultPrevented ||
            !uiLayerOwnsEvent(event, this.elements.popup) ||
            event.button !== 0
        ) {
            return;
        }
        const target = event.target;
        if (
            !(target instanceof this.view.Node) ||
            this.elements.popup.contains(target) ||
            isDrawerToasterTarget(target, this.documentRef) ||
            this.options.trigger?.contains(target)
        ) {
            return;
        }
        this.callbacks.close('outside-press', event);
    };

    /**
     * Checks for programmatic focus moves outside the top drawer.
     *
     * Modal modes return focus to the popup while keeping global Toaster actions accessible. A
     * nonmodal drawer may close on focus loss if outside dismissal is enabled.
     *
     * @param event Document event for the newly focused target.
     */
    private readonly focusIn = (event: FocusEvent): void => {
        if (!this.options.open || !uiLayerOwnsEvent(event, this.elements.popup)) {
            return;
        }
        const target = event.target;
        if (
            !(target instanceof this.view.Node) ||
            this.elements.popup.contains(target) ||
            isDrawerToasterTarget(target, this.documentRef)
        ) {
            return;
        }
        if (this.options.modal !== false) {
            this.elements.popup.focus({ preventScroll: true });
        } else if (this.options.pointerDismissal && !this.options.trigger?.contains(target)) {
            this.callbacks.close('focus-out', event);
        }
    };

    /**
     * Prepares geometry before the first captured movement.
     *
     * Stop waiting for the previous transition and measure the drawer before writing
     * coordinates. Reuse those measurements throughout the gesture to avoid layout reads.
     */
    private startSwipe(): void {
        this.cancelTransition();
        this.measure();
        this.setSwiping(true);
    }

    /**
     * Stores the latest offset and schedules one CSS write per frame.
     *
     * Coalesce pointer events and apply gradual resistance when dragging past the open edge.
     *
     * @param movement Offset from the gesture origin in pixels along the closing direction.
     */
    private moveSwipe(movement: number): void {
        this.movement = dampDrawerMovement(this.snapOffset, movement);
        if (this.dragFrame === null) {
            this.dragFrame = this.view.requestAnimationFrame(() => {
                this.dragFrame = null;
                this.flushSwipe();
            });
        }
    }

    /**
     * Applies the latest position and backdrop opacity synchronously.
     *
     * Avoid DOM measurements and Angular signal writes. On release, cancel the pending frame so
     * a stale coordinate cannot overwrite the final style.
     */
    private flushSwipe(): void {
        this.cancelDragFrame();
        const vertical = isVerticalDrawer(this.options.direction);
        const movement = this.movement * drawerDirectionSign(this.options.direction);
        this.elements.popup.style.setProperty('--drawer-swipe-movement-x', `${vertical ? 0 : movement}px`);
        this.elements.popup.style.setProperty('--drawer-swipe-movement-y', `${vertical ? movement : 0}px`);
        const size = vertical ? this.popupHeight : this.popupWidth;
        this.swipeProgress = clampDrawerValue((this.snapOffset + this.movement) / Math.max(1, size), 0, 1);
        this.elements.popup.style.setProperty('--drawer-swipe-progress', `${this.swipeProgress}`);
        this.elements.backdrop?.style.setProperty('--drawer-swipe-progress', `${this.swipeProgress}`);
        this.parent?.syncStack();
    }

    /**
     * Chooses a snap point or dismissal from gesture distance and velocity.
     *
     * Ask the caller to approve the snap point first. On dismissal, commit it only after
     * `openChangeDetails` accepts the close. Cancellation preserves the previous point.
     *
     * @param movement Final displacement in pixels toward dismissal.
     * @param velocity Velocity of the last segment in pixels per millisecond.
     * @param event Pointer or touch release event.
     * @param averageVelocity Average velocity over the entire gesture, used to detect a
     *     reversal on release.
     */
    private releaseSwipe(movement: number, velocity: number, event: Event, averageVelocity: number): void {
        this.flushSwipe();
        const size = isVerticalDrawer(this.options.direction) ? this.popupHeight : this.popupWidth;
        let commitClosedSnap: (() => void) | null = null;
        if (this.resolvedPoints.length > 0) {
            const target = chooseDrawerSnapPoint(
                this.resolvedPoints,
                this.snapOffset,
                movement,
                velocity,
                size,
                this.options.sequential,
                averageVelocity,
            );
            if (target) {
                const commit = this.callbacks.prepareSnap(target.value, event);
                if (commit) {
                    commit();
                    this.options = { ...this.options, snapPoint: target.value };
                }
                this.settleSwipe();
                return;
            }
            commitClosedSnap = this.callbacks.prepareSnap(null, event);
            if (!commitClosedSnap) {
                this.settleSwipe();
                return;
            }
        } else if (
            movement <= 0 ||
            (velocity < 0.5 && movement < Math.max(10, size * this.options.closeThreshold))
        ) {
            this.settleSwipe();
            return;
        }
        const strength = drawerReleaseStrength(Math.max(0, size - this.snapOffset - movement), velocity);
        this.elements.popup.style.setProperty('--drawer-swipe-strength', `${strength}`);
        this.elements.backdrop?.style.setProperty('--drawer-swipe-strength', `${strength}`);
        if (this.callbacks.close('swipe', event)) {
            commitClosedSnap?.();
            // Apply the final style immediately, before the next Angular render.
            this.options = { ...this.options, open: false };
            this.close();
        } else {
            this.settleSwipe();
        }
    }

    /**
     * Returns to the committed snap point after a canceled or short gesture.
     *
     * Re-enable CSS transitions before resetting the position for a smooth return. An ongoing
     * close follows its existing path.
     */
    private settleSwipe(): void {
        this.setSwiping(false);
        if (this.phase === 'closing') {
            return;
        }
        this.resetMovement();
        this.measure();
        if (this.phase === 'opening') {
            this.scheduleCompletion();
        }
    }

    /**
     * Propagates the captured gesture state to the drawer, backdrop, and ancestors.
     *
     * CSS suspends transitions only during movement so the parent stack can expand continuously
     * behind a dragged child.
     *
     * @param value Whether a drag is active.
     */
    private setSwiping(value: boolean): void {
        this.swiping = value;
        this.elements.popup.toggleAttribute('data-swiping', value);
        this.elements.backdrop?.toggleAttribute('data-swiping', value);
        this.parent?.syncStack();
    }

    /**
     * Clears temporary gesture coordinates and dismissal velocity.
     *
     * The selected snap point is stored separately and remains unchanged. This reset avoids an
     * Angular render both after a short gesture and after dismissal completes.
     */
    private resetMovement(): void {
        this.movement = 0;
        this.flushSwipe();
        this.elements.popup.style.setProperty('--drawer-swipe-strength', '1');
        this.elements.backdrop?.style.setProperty('--drawer-swipe-strength', '1');
    }

    /**
     * Registers a mounted child drawer in the logical stack.
     *
     * Keep the child present through the exit transition to prevent premature focus return.
     * Recalculate geometry immediately after registration.
     *
     * @param child Controller of the child drawer that started opening.
     */
    private addChild(child: UiDrawerController): void {
        this.children.add(child);
        this.syncStack();
    }

    /**
     * Unregisters a child drawer when its visible lifecycle ends.
     *
     * Recomputes depth, front layer height, and access to parent content. Deleting from the Set
     * is safe during repeated cleanup of a closed controller.
     *
     * @param child Controller of the closed or destroyed child.
     */
    private removeChild(child: UiDrawerController): void {
        this.children.delete(child);
        this.syncStack();
    }

    /**
     * Reconciles stack geometry with child drawer states.
     *
     * A closing child stops scaling down its parent but blocks access to parent content through
     * the transition. Dimensions propagate upward without DOM queries.
     */
    private syncStack(): void {
        const front = Array.from(this.children).at(-1);
        const count = this.nestedCount();
        const { popup, content } = this.elements;
        // Fix the drawer's height only while stacked or exiting. Normally `auto` lets forms and
        // asynchronous content grow.
        if (count > 0 || this.phase === 'closing') {
            popup.style.setProperty('--drawer-height', `${this.popupHeight}px`);
        } else {
            popup.style.removeProperty('--drawer-height');
        }
        popup.style.setProperty('--nested-drawers', `${count}`);
        popup.style.setProperty(
            '--drawer-frontmost-height',
            `${front?.frontmostHeight() ?? this.popupHeight}px`,
        );
        popup.toggleAttribute('data-nested-drawer-open', count > 0);
        popup.toggleAttribute('data-nested-drawer-swiping', front?.anySwiping() ?? false);
        if (front) {
            popup.style.setProperty('--drawer-swipe-progress', `${front.frontmostProgress()}`);
        } else if (!this.swiping) {
            popup.style.setProperty('--drawer-swipe-progress', '0');
        }
        content.inert = this.children.size > 0;
        this.parent?.syncStack();
    }

    /**
     * Counts opening and open descendants for stack scaling.
     *
     * Closing drawers stay registered but stop contributing visual offsets, letting the parent
     * recover as they leave.
     *
     * @returns Number of visually active descendants.
     */
    private nestedCount(): number {
        return Array.from(this.children).reduce((count, child) => {
            const visible = child.phase === 'opening' || child.phase === 'open';
            return count + (visible ? 1 + child.nestedCount() : 0);
        }, 0);
    }

    /**
     * Follows the logical chain of descendants to find the front drawer's height.
     *
     * Controllers establish parentage because portals can be siblings in the DOM. With no
     * descendants, use the drawer's own cached height.
     *
     * @returns Front layer height in pixels.
     */
    private frontmostHeight(): number {
        return Array.from(this.children).at(-1)?.frontmostHeight() ?? this.popupHeight;
    }

    /**
     * Checks for an active gesture in the front branch of a nested stack.
     *
     * Suspend geometry transitions on ancestors while the finger moves. Hidden sibling branches
     * have no effect on the current animation.
     *
     * @returns `true` if this drawer or its front child is being dragged.
     */
    private anySwiping(): boolean {
        return this.swiping || (Array.from(this.children).at(-1)?.anySwiping() ?? false);
    }

    /**
     * Reads the active gesture progress of the front descendant.
     *
     * Ignore the stored position of a completed gesture so a reopened drawer cannot inherit the
     * previous dismissal opacity.
     *
     * @returns Normalized progress from 0 to 1.
     */
    private frontmostProgress(): number {
        return (
            Array.from(this.children).at(-1)?.frontmostProgress() ?? (this.swiping ? this.swipeProgress : 0)
        );
    }

    /**
     * Derives the completion deadline from the drawer's actual CSS transition.
     *
     * The timer covers a missing `transitionend`, for example after a style change. With
     * reduced motion, a zero duration completes immediately.
     */
    private scheduleCompletion(): void {
        if (this.completionTimer !== null) {
            this.view.clearTimeout(this.completionTimer);
        }
        const duration = drawerTransitionDuration(this.elements.popup);
        if (duration === 0) {
            this.completeTransition();
            return;
        }
        this.completionTimer = this.view.setTimeout(() => this.completeTransition(), duration + 50);
    }

    /**
     * Accepts transform completion only from the drawer itself.
     *
     * Ignore bubbling child transitions and active gestures. The phase check makes duplicate
     * events after a timer harmless.
     *
     * @param event Native CSS transition completion event.
     */
    private readonly transitionEnd = (event: TransitionEvent): void => {
        if (event.target === this.elements.popup && event.propertyName === 'transform' && !this.swiping) {
            this.completeTransition();
        }
    };

    /**
     * Completes only the transition that matches the current open state.
     *
     * Reopening cancels removal scheduled by an earlier close. Emit completion after releasing
     * modal locks and restoring focus.
     */
    private completeTransition(): void {
        if (this.destroyed) {
            return;
        }
        if (this.phase === 'closing' && !this.options.open) {
            this.finishClose();
            this.callbacks.complete(false);
            if (!(this.callbacks.shouldKeepMounted?.() ?? this.options.keepMounted)) {
                this.callbacks.unmount();
            }
        } else if (this.phase === 'opening' && this.options.open) {
            this.cancelTransition();
            this.phase = 'open';
            this.callbacks.complete(true);
        }
    }

    /**
     * Releases modal locks and makes a retained portal noninteractive.
     *
     * Hide the viewport and backdrop together so no invisible layer intercepts clicks. Return
     * focus from the drawer or its anchored descendants to an available owner. Preserve
     * deliberate outside focus. Only the top layer restores focus lost to the document, leaving
     * independent windows alone.
     */
    private finishClose(): void {
        const active = this.documentRef.activeElement;
        const resetToDocument =
            active === this.documentRef.body || active === this.documentRef.documentElement;
        const ownsFocus =
            uiLayerContainsNode(this.elements.popup, active) ||
            (resetToDocument && uiLayerOwnsEvent(new this.view.Event('focus'), this.elements.popup));
        this.cancelTransition();
        this.phase = 'closed';
        this.deactivate();
        this.parent?.removeChild(this);
        this.elements.viewport.hidden = true;
        if (this.elements.backdrop) {
            this.elements.backdrop.hidden = true;
        }
        this.elements.popup.setAttribute('data-closed', '');
        this.elements.popup.inert = true;
        this.elements.popup.setAttribute('aria-hidden', 'true');
        this.resetMovement();
        if (ownsFocus && this.options.restoreFocus) {
            const target = resolveDrawerFocus(
                this.options.finalFocus === true ? undefined : this.options.finalFocus,
                this.options.trigger ?? this.previousFocus,
                this.elements.popup,
            );
            if (target?.isConnected && !target.closest('[inert]')) {
                target.focus({ preventScroll: true });
            }
        }
    }

    /**
     * Cancels the start frame and fallback timer for the current transition.
     *
     * Clear references immediately on cancellation so stale open or close callbacks cannot run
     * after a state change.
     */
    private cancelTransition(): void {
        if (this.frame !== null) {
            this.view.cancelAnimationFrame(this.frame);
            this.frame = null;
        }
        if (this.completionTimer !== null) {
            this.view.clearTimeout(this.completionTimer);
            this.completionTimer = null;
        }
    }

    /**
     * Cancels a pending drag position update.
     *
     * Release writes the final position synchronously. An older frame must not overwrite the
     * dismissal animation.
     */
    private cancelDragFrame(): void {
        if (this.dragFrame !== null) {
            this.view.cancelAnimationFrame(this.dragFrame);
            this.dragFrame = null;
        }
    }
}
