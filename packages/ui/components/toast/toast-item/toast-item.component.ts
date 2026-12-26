import { uiLabel } from '../../../utils/locale';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterNextRender,
    computed,
    inject,
    input,
    output,
    signal,
    viewChild,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { UiIconComponent } from '../../../utils/icon.component';

import { UI_TOAST_DEFAULT_ICONS } from '../toast.icons';
import { UiToastService } from '../toast.service';
import { readToastSwipeTransform, ToastSwipeGesture } from '../toast.swipe';
import type { ToastSwipeDirection, ToastSwipeMovement, ToastSwipeTransform } from '../toast.swipe';
import type {
    UiToastAction,
    UiToastActionContext,
    UiToastDismissReason,
    UiToastId,
    UiToastPosition,
    UiToastRecord,
    UiToastTemplateContext,
    UiToastUpdate,
} from '../toast.types';
import { getStackDirection, getToastPalette, isFiniteDuration, splitPosition } from '../toast.utils';

/**
 * Ties the pointer, pause, and dismissal to the original card instance. Reusing its ID cannot
 * transfer a pending gesture to a new toast.
 */
interface SwipeSession {
    readonly pointerId: number;
    readonly pointerType: string;
    readonly gesture: ToastSwipeGesture;
    readonly releasePause: () => void;
    readonly dismiss: () => void;
}

/** Elements that need their own click, input, scroll, or text selection behavior. */
const SWIPE_IGNORE_SELECTOR = [
    'button', 'a', 'input', 'select', 'textarea',
    '[role="button"]', '[role="link"]', '[role="slider"]', '[role="textbox"]',
    '[contenteditable]:not([contenteditable="false"])', '[tabindex]',
    '[data-ui-toast-swipe-ignore]', '[data-base-ui-swipe-ignore]',
].join(', ');

/**
 * Renders and measures one card and handles its actions and dismissal gesture. Measures content
 * before scaling. The exiting DOM retains its last dimensions until the animation finishes, even
 * after Angular destroys the component.
 */
@Component({
    selector: 'ui-toast-item',
    imports: [NgTemplateOutlet, UiIconComponent],
    templateUrl: './toast-item.component.html',
    styleUrl: './toast-item.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        'data-ui-toast-item': '',
        '[attr.data-unstyled]': 'currentToast().unstyled === true',
        '[attr.data-dismissible]': 'currentToast().dismissible !== false',
        '[class]': 'currentToast().classNames?.toast ?? ""',
        'data-entering': '',
        '[attr.data-front]': 'front()',
        '[attr.data-expanded]': 'expanded()',
        '[attr.data-limited]': 'limited()',
        '[attr.data-dragging]': 'dragging()',
        '[attr.data-overflowing]': 'overflowing()',
        '[attr.data-y]': 'axis().y',
        '[attr.data-x]': 'axis().x',
        '[attr.data-swipe-direction]': 'swipeDirection()',
        '[attr.data-toast-id]': 'currentToast().id',
        '[attr.role]': 'currentToast().type === "error" ? "alert" : "status"',
        'aria-atomic': 'true',
        '[attr.aria-labelledby]': 'currentToast().title && !currentToast().template ? titleId() : null',
        '[attr.aria-describedby]': 'currentToast().description && !currentToast().template ? descriptionId() : null',
        '[attr.aria-hidden]': 'limited() ? "true" : null',
        '[attr.tabindex]': 'interactive() ? 0 : -1',
        '[attr.inert]': 'interactive() ? null : ""',
        '[style.--ui-toast-transform]': 'transform()',
        '[style.--ui-toast-exit-transform]': 'exitTransform()',
        '[style.--ui-toast-enter-y]': 'axis().y === "top" ? "-150%" : "150%"',
        '[style.--ui-toast-background]': 'palette().background',
        '[style.--ui-toast-border]': 'palette().border',
        '[style.--ui-toast-color]': 'palette().text',
        '[style.--ui-toast-description]': 'palette().description',
        '[style.height.px]': 'expanded() ? boundedHeight() : frontHeight()',
        '[style.z-index]': '1000 - index()',
        '[style.touch-action]': 'overflowing() ? "pan-y" : "none"',
        '(pointerdown)': 'onPointerDown($event)',
        '(pointermove)': 'onPointerMove($event)',
        '(pointerup)': 'onPointerUp($event)',
        '(pointercancel)': 'onPointerCancel($event)',
        '(lostpointercapture)': 'onPointerCancel($event)',
    },
})
export class UiToastItemComponent implements OnDestroy {
    /** Full toast model. Updating the same ID preserves the DOM and stack. */
    public readonly toast = input.required<UiToastRecord>();
    /** Determines the entry edge, coordinate origin, and swipe direction. */
    public readonly position = input.required<UiToastPosition>();
    /** Index zero identifies the newest card at the front. */
    public readonly index = input.required<number>();
    /** Expanding the stack makes actions available on all visible cards. */
    public readonly expanded = input.required<boolean>();
    /** Sum of unscaled natural heights and gaps before this card. */
    public readonly offset = input.required<number>();
    /** Shared collapsed height measured from the front toast. */
    public readonly frontHeight = input.required<number>();
    /** Shows progress only for toasts with a finite duration. */
    public readonly progressBar = input.required<boolean>();
    /**
     * Reads the remaining time from the engine only for cards in a shared Toaster. Standalone
     * cards default to a fully controlled input model, including their own progress.
     */
    public readonly liveClock = input(false);
    /** Available viewport height. A standalone card has no default limit. */
    public readonly maxHeight = input(Number.POSITIVE_INFINITY);
    /** Visible strip of the next card in a collapsed stack. */
    public readonly collapsedOffset = input(12);
    /** Cards beyond the visible limit fade out and become unfocusable. */
    public readonly limited = input(false);
    /** Accessible labels are also available when using the card without `ui-toaster`. */
    public readonly closeLabel = input($localize`:@@components.toast.item.text.001:Закрыть уведомление`);
    protected readonly localizedCloseLabel = uiLabel(this.closeLabel, 'components.toast.item.text.001', 'Dismiss notification');
    public readonly fullTextLabel = input($localize`:@@components.toast.item.text.002:Полный текст уведомления`);
    protected readonly localizedFullTextLabel = uiLabel(this.fullTextLabel, 'components.toast.item.text.002', 'Full notification text');
    /** Natural height including the border, unaffected by scaling. */
    public readonly heightChange = output<{ readonly id: UiToastId; readonly height: number }>();
    /** Keeps the entire stack expanded until pointer capture ends or is canceled. */
    public readonly interactionChange = output<boolean>();

    private readonly service = inject(UiToastService);

    /**
     * Subscribes a mounted Toaster card only to its own timer fields. Content always comes from
     * the input. A standalone card without `liveClock` ignores engine entries with a matching ID.
     * The queue layout stays stable.
     */
    protected readonly currentToast = computed(() => {
        const model = this.toast();
        if (!this.liveClock()) return model;
        const current = this.service.getToast(model.id);
        if (
            !current ||
            (current.remainingMs === model.remainingMs && current.isPaused === model.isPaused)
        ) {
            return model;
        }
        return { ...model, remainingMs: current.remainingMs, isPaused: current.isPaused };
    });
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
    private observer: ResizeObserver | null = null;
    private swipe: SwipeSession | null = null;
    private destroyed = false;
    private leavePrepared = false;
    private readonly naturalHeight = signal(78);
    private readonly movement = signal<ToastSwipeMovement>({ x: 0, y: 0 });
    private readonly dragOrigin = signal<ToastSwipeTransform | null>(null);

    protected readonly dragging = computed(() => this.dragOrigin() !== null);
    protected readonly swipeDirection = signal<ToastSwipeDirection | null>(null);
    protected readonly front = computed(() => this.index() === 0);
    protected readonly interactive = computed(() => !this.limited() && (this.front() || this.expanded()));
    protected readonly axis = computed(() => splitPosition(this.position()));
    protected readonly boundedHeight = computed(() => Math.min(this.naturalHeight(), this.maxHeight()));
    protected readonly overflowing = computed(() => this.naturalHeight() > this.maxHeight());
    protected readonly palette = computed(() => getToastPalette(this.currentToast().type, this.currentToast().richColors));
    protected readonly icon = computed(() => this.currentToast().hasCustomIcon
        ? this.currentToast().icon
        : UI_TOAST_DEFAULT_ICONS[this.currentToast().type]);
    protected readonly titleId = computed(() => `ui-toast-${this.currentToast().id}-title`);
    protected readonly descriptionId = computed(() => `ui-toast-${this.currentToast().id}-description`);
    protected readonly showProgress = computed(() => this.progressBar() && isFiniteDuration(this.currentToast().duration));
    protected readonly progressRatio = computed(() => Math.max(0, Math.min(1,
        (this.currentToast().remainingMs ?? 0) / this.currentToast().duration)));

    /** Compensates for reduced height relative to the stack's origin at the screen edge. */
    private readonly stackOffset = computed(() => {
        const offset = this.expanded()
            ? this.offset()
            : this.index() * this.collapsedOffset() + (1 - this.scale()) * this.frontHeight();
        return getStackDirection(this.position()) * offset;
    });
    private readonly scale = computed(() => this.expanded() ? 1 : Math.max(0, 1 - this.index() * 0.1));

    /** Keep the captured card's position fixed while allowing the rest of the stack to reflow. */
    protected readonly transform = computed(() => {
        const { x, y } = this.movement();
        const origin = this.dragOrigin();
        if (origin) {
            return `translateX(${origin.x + x}px) translateY(${origin.y + y}px) scale(${origin.scale})`;
        }
        return `translateX(${x}px) translateY(${y + this.stackOffset()}px) scale(${this.scale()})`;
    });

    /** Continues the swipe on exit or moves the card toward the top or bottom screen edge. */
    protected readonly exitTransform = computed(() => {
        const { x, y } = this.movement();
        const direction = this.swipeDirection();
        if (direction === 'left' || direction === 'right') {
            const sign = direction === 'left' ? '-' : '+';
            return `translateX(calc(${x}px ${sign} 150%)) translateY(${this.stackOffset() + y}px)`;
        }
        const up = direction === 'up' || (!direction && this.axis().y === 'top');
        return `translateY(calc(${y}px ${up ? '-' : '+'} 150%))`;
    });

    /**
     * Supplies the template with current content and timer fields for one card. Context operations
     * preserve the toast ID across updates and dismissal.
     */
    protected readonly templateContext = computed<UiToastTemplateContext>(() => ({
        $implicit: this.currentToast(),
        toast: this.currentToast(),
        dismiss: this.dismissFromContext,
        update: this.updateFromContext,
    }));
    private readonly actionContext = computed<UiToastActionContext>(() => this.templateContext());

    /** Starts measuring after browser rendering, avoiding DOM access during SSR. */
    public constructor() {
        afterNextRender(() => {
            this.observeContent();
            this.startEntry();
        });
    }

    /** Captures exit settings, releases the gesture, and removes the departing card from the tab order. */
    public ngOnDestroy(): void {
        this.prepareLeave();
        this.destroyed = true;
        this.observer?.disconnect();
        this.releasePointer();
        const element = this.hostElement.nativeElement;
        element.inert = true;
        element.setAttribute('aria-hidden', 'true');
    }

    /** Keeps close button clicks from reaching the card's custom click handlers. */
    protected dismiss(event: MouseEvent): void {
        event.stopPropagation();
        this.dismissFromContext('dismiss');
    }

    /**
     * Runs the action and dismisses only the original toast instance. `preventDefault()` cancels
     * automatic dismissal, while `ctx.update` preserves it. A reentrant callback can create a
     * replacement with the same ID without dismissing it.
     */
    protected runAction(action: UiToastAction, reason: UiToastDismissReason, event: MouseEvent): void {
        const dismiss = this.service.captureDismiss(this.currentToast().id, reason);
        try {
            action.onClick?.(this.actionContext(), event);
        } finally {
            // A callback can dismiss a toast and reuse its ID before rendering.
            // Angular reuses the component. The old toast's pending exit must
            // leave the replacement free to handle its own swipe. The actual
            // departure captures its state again in ngOnDestroy.
            this.leavePrepared = false;
        }
        if (!event.defaultPrevented) {
            dismiss();
        }
    }

    /**
     * Starts a single primary pointer gesture only on dismissible cards. Inputs, buttons, and
     * scroll areas keep their own behavior.
     * @param event Native pointer press on the toast surface.
     */
    protected onPointerDown(event: PointerEvent): void {
        if (
            this.currentToast().dismissible === false ||
            !this.interactive() ||
            this.swipe ||
            event.button !== 0 ||
            event.isPrimary === false
        ) {
            return;
        }
        const element = this.hostElement.nativeElement;
        const ignored = event.target instanceof Element ? event.target.closest(SWIPE_IGNORE_SELECTOR) : null;
        if (ignored && ignored !== element) {
            return;
        }
        const style = element.ownerDocument.defaultView?.getComputedStyle(element);
        this.dragOrigin.set(readToastSwipeTransform(style?.transform, {
            x: 0, y: this.stackOffset(), scale: this.scale(),
        }));
        this.swipe = {
            pointerId: event.pointerId,
            pointerType: event.pointerType,
            gesture: new ToastSwipeGesture(this.position(), { x: event.clientX, y: event.clientY }),
            releasePause: this.service.pauseForInteraction(this.currentToast().id),
            dismiss: this.service.captureDismiss(this.currentToast().id, 'dismiss'),
        };
        const ownerDocument = element.ownerDocument;
        ownerDocument.addEventListener('pointerup', this.onDocumentPointerUp);
        ownerDocument.addEventListener('pointercancel', this.onDocumentPointerCancel);
        element.addEventListener('touchmove', this.preventTouchScroll, { passive: false });
        element.setPointerCapture?.(event.pointerId);
        this.interactionChange.emit(true);
        // Capturing the surface leaves keyboard focus and text selection unchanged.
        event.preventDefault();
    }

    /** Moves only the captured card, preserving the actual starting point of its path. */
    protected onPointerMove(event: PointerEvent): void {
        const swipe = this.swipe;
        if (!swipe || event.pointerId !== swipe.pointerId) {
            return;
        }
        event.preventDefault();
        swipe.gesture.update({ x: event.clientX, y: event.clientY });
        this.movement.set(swipe.gesture.movement);
    }

    /**
     * Dismisses the original toast after a sufficiently long outward swipe and releases capture.
     * Short or inward gestures return the card to its previous position. Recheck the current
     * policy before dismissal because `update` can disable it after `pointerdown`, even before
     * Angular renders. Release gesture geometry and handlers even if the toast was replaced or a
     * callback threw.
     */
    protected onPointerUp(event: PointerEvent): void {
        const swipe = this.swipe;
        if (!swipe || event.pointerId !== swipe.pointerId) {
            return;
        }
        const toast = this.liveClock()
            ? this.service.getToast(this.toast().id)
            : this.currentToast();
        if (!toast || toast.dismissible === false) {
            this.resetSwipe();
            return;
        }
        this.onPointerMove(event);
        const direction = swipe.gesture.dismissDirection;
        if (direction) {
            this.swipeDirection.set(direction);
            this.prepareLeave();
            try {
                swipe.dismiss();
            } finally {
                // A replacement with the same ID can reuse the Angular component.
                // Discard the previous gesture's offset and pending exit.
                this.leavePrepared = false;
                this.swipeDirection.set(null);
                this.resetSwipe();
                if (!this.liveClock() || this.service.getToast(this.toast().id)) {
                    // The signal returned to null before rendering, so Angular will
                    // leave the attribute and style written manually by prepareLeave.
                    const element = this.hostElement.nativeElement;
                    element.removeAttribute('data-swipe-direction');
                    element.style.setProperty('--ui-toast-exit-transform', this.exitTransform());
                }
            }
        } else {
            this.resetSwipe();
        }
    }

    /** Losing capture or canceling a system gesture releases only the pause owned by that gesture. */
    protected onPointerCancel(event: PointerEvent): void {
        if (event.pointerId === this.swipe?.pointerId) {
            this.resetSwipe();
        }
    }

    /**
     * Dismisses the toast from its template or an explicit owner action. Preserves the current
     * visual position for the exit animation.
     */
    private readonly dismissFromContext = (reason: UiToastDismissReason = 'dismiss'): void => {
        this.prepareLeave();
        this.service.dismiss(this.currentToast().id, reason);
    };

    /**
     * Applies a patch to the toast that owns the custom template. The shared engine retains its
     * ID, route, and any options omitted from the patch.
     */
    private readonly updateFromContext = (patch: UiToastUpdate): void => {
        this.service.update(this.currentToast().id, patch);
    };

    /** Returns the card to the stack while preserving pauses unrelated to the gesture. */
    private resetSwipe(): void {
        this.releasePointer();
        this.dragOrigin.set(null);
        this.movement.set({ x: 0, y: 0 });
    }

    /** Clears the session before releasing capture so `lostpointercapture` cannot repeat cleanup. */
    private releasePointer(): void {
        const swipe = this.swipe;
        this.swipe = null;
        if (!swipe) {
            return;
        }
        const element = this.hostElement.nativeElement;
        element.ownerDocument.removeEventListener('pointerup', this.onDocumentPointerUp);
        element.ownerDocument.removeEventListener('pointercancel', this.onDocumentPointerCancel);
        element.removeEventListener('touchmove', this.preventTouchScroll);
        if (element.hasPointerCapture?.(swipe.pointerId)) {
            element.releasePointerCapture(swipe.pointerId);
        }
        swipe.releasePause();
        this.interactionChange.emit(false);
    }

    /** Finishes the gesture even after a release outside the card or without pointer capture support. */
    private readonly onDocumentPointerUp = (event: PointerEvent): void => this.onPointerUp(event);

    /** Uses the same cleanup for a system cancellation outside the card as for a local cancellation. */
    private readonly onDocumentPointerCancel = (event: PointerEvent): void => this.onPointerCancel(event);

    /** Safari requires a non-passive touchmove listener in addition to pointermove.preventDefault(). */
    private readonly preventTouchScroll = (event: TouchEvent): void => {
        if (this.swipe?.pointerType === 'touch' && event.cancelable) {
            event.preventDefault();
        }
    };

    /**
     * Records the direction and endpoint before Angular removes the view. Signal bindings may not
     * update in the same event as dismissal, so write the swipe direction and animation origin
     * directly to the departing DOM.
     */
    private prepareLeave(): void {
        if (this.leavePrepared) {
            return;
        }
        this.leavePrepared = true;
        const element = this.hostElement.nativeElement;
        element.style.setProperty('--ui-toast-exit-transform', this.exitTransform());
        element.setAttribute('data-dragging', 'false');
        const direction = this.swipeDirection();
        if (direction) {
            element.setAttribute('data-swipe-direction', direction);
        }
    }

    /**
     * Releases the explicit initial state after measuring content for the first time. Reading
     * `offsetHeight` in `observeContent` has already committed that state in the browser. The
     * attribute survives intermediate Angular style calculations that could otherwise consume
     * `@starting-style` before inputs are set. Normal CSS transitions handle subsequent stack
     * changes.
     */
    private startEntry(): void {
        if (!this.destroyed) {
            this.hostElement.nativeElement.removeAttribute('data-entering');
        }
    }

    /** Observes the content size before transforms to prevent feedback between scale and height. */
    private observeContent(): void {
        if (this.destroyed) {
            return;
        }
        const content = this.content().nativeElement;
        this.measure(content.offsetHeight);
        if (typeof ResizeObserver === 'undefined') {
            return;
        }
        this.observer = new ResizeObserver((entries) => {
            const entry = entries[0];
            if (entry && !this.destroyed) {
                this.measure(entry.borderBoxSize?.[0]?.blockSize ?? content.offsetHeight);
            }
        });
        this.observer.observe(content);
    }

    /**
     * Adds the outer border to the measured natural content height. Notifies the parent only when
     * the resulting pixel height changes.
     */
    private measure(contentHeight: number): void {
        const height = Math.ceil(contentHeight) + 2;
        if (!Number.isFinite(height) || height <= 2 || height === this.naturalHeight()) {
            return;
        }
        this.naturalHeight.set(height);
        this.heightChange.emit({ id: this.currentToast().id, height });
    }
}
