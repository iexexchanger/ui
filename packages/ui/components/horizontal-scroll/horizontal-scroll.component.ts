import { preventUiDefault } from '../../utils/activation';
import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterNextRender,
    computed,
    effect,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';

import { UiIconComponent } from '../../utils/icon.component';
import { getRtlScrollAxisType, RtlScrollAxisType } from '@angular/cdk/platform';
import { ChevronLeft, ChevronRight } from '@lucide/icons';

import { UiButtonComponent } from '@ui/components/button';
import { UiViewportService } from '@ui/core/viewport';

import { cn, ownsContainerNavigation } from '../../utils';
import { isUiFocusAvailable } from '../../utils/focus';

/**
 * Scroll direction.
 */
type UiHorizontalScrollDirection = 'left' | 'right';

/**
 * Keyboard navigation direction.
 */
type UiHorizontalScrollFocusDirection = 'previous' | 'next' | 'first' | 'last';

/**
 * Card and physical left edge in content coordinates. One measurement supports sorting, neighbor
 * lookup, and scroll targeting.
 */
interface HorizontalScrollItemPosition {
    readonly element: HTMLElement;
    readonly left: number;
}

/**
 * Tolerance that prevents arrow flicker at fractional `scrollLeft` values.
 */
const SCROLL_EPSILON = 2;

/**
 * Space to leave at the edges when revealing an item.
 */
const EDGE_SAFE_PADDING = 12;

/**
 * Reserve the full area under each overlay arrow (`position:absolute; size-7`, or 28 px).
 * `EDGE_SAFE_PADDING` alone would count an item hidden beneath the arrow as visible. Include the
 * arrow width as well as the usual padding.
 */
const EDGE_SAFE_PADDING_WITH_ARROW = 40;

/**
 * Minimum distance to scroll with an arrow.
 */
const MIN_PAGE_DISTANCE = 136;

/**
 * Fraction of the viewport covered by an arrow press.
 */
const PAGE_DISTANCE_RATIO = 0.82;

/**
 * Snap targets near either edge to zero or the maximum offset.
 */
const END_SNAP_DISTANCE = 32;

/**
 * Delay before verifying the final position after native smooth scrolling.
 */
const SCROLL_SETTLE_DELAY_MS = 420;

/**
 * Distance beyond which a pointer gesture counts as a drag or swipe instead of a click.
 */
const CLICK_REVEAL_DRAG_THRESHOLD = 8;

/**
 * Horizontal scrolling row for filters, chips, natural-width tabs, and navigation lists. Manages
 * overflow, arrows, keyboard navigation, and item visibility while leaving application behavior to
 * the caller.
 */
@Component({
    selector: 'ui-horizontal-scroll',
    imports: [UiIconComponent, UiButtonComponent],
    templateUrl: './horizontal-scroll.component.html',
    styleUrl: './horizontal-scroll.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiHorizontalScrollComponent {
    /**
     * Clears the pending timeout on destruction.
     */
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Uses the shared Angular CDK viewport service to avoid additional window resize listeners.
     */
    private readonly viewport = inject(UiViewportService);

    /**
     * Scrollable container.
     */
    private readonly scrollerRef = viewChild<ElementRef<HTMLDivElement>>('scroller');

    /**
     * Track containing projected content.
     */
    private readonly trackRef = viewChild<ElementRef<HTMLDivElement>>('track');

    /**
     * Watches for size changes to the scroller and the projected track.
     */
    private resizeObserver: ResizeObserver | null = null;

    /**
     * Detects changes to the structure and dimensions of projected content.
     */
    private contentObserver: MutationObserver | null = null;

    /**
     * Batches observer and viewport notifications into a single layout read.
     */
    private layoutRefreshQueued = false;

    /**
     * Timer for the final `scrollLeft` correction.
     */
    private scrollCorrectionTimer: ReturnType<typeof setTimeout> | null = null;

    /**
     * Whether the first render has completed.
     */
    private hasRendered = false;

    /**
     * Scroll offset at pointerdown. Distinguishes an edge item click from a click dispatched after
     * a horizontal swipe.
     */
    private pointerDownScrollLeft: number | null = null;

    /**
     * Pointer's horizontal position at pointerdown.
     */
    private pointerDownClientX: number | null = null;

    /**
     * CSS selector for managed items. Mark each item with `data-ui-horizontal-scroll-item`.
     */
    readonly itemSelector = input<string>('[data-ui-horizontal-scroll-item]');

    /**
     * Additional track classes.
     */
    readonly trackClass = input<string>('');

    /**
     * Accessible group label.
     */
    readonly ariaLabel = input<string>(
        $localize`:@@components.horizontal-scroll.horizontal-scroll.text.001:Горизонтальный список`,
    );
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'components.horizontal-scroll.horizontal-scroll.text.001', 'Horizontal list');

    /**
     * Accessible label for the left arrow.
     */
    readonly scrollLeftLabel = input<string>(
        $localize`:@@components.horizontal-scroll.horizontal-scroll.text.002:Показать предыдущие элементы`,
    );
    protected readonly localizedScrollLeftLabel = uiLabel(this.scrollLeftLabel, 'components.horizontal-scroll.horizontal-scroll.text.002', 'Show previous items');

    /**
     * Accessible label for the right arrow.
     */
    readonly scrollRightLabel = input<string>(
        $localize`:@@components.horizontal-scroll.horizontal-scroll.text.003:Показать следующие элементы`,
    );
    protected readonly localizedScrollRightLabel = uiLabel(this.scrollRightLabel, 'components.horizontal-scroll.horizontal-scroll.text.003', 'Show next items');

    /**
     * Current offset, scroll limit, and text direction.
     */
    private readonly scrollState = signal({
        left: 0,
        max: 0,
        rtl: false,
    });

    /** Previous and next labels follow reading order. Arrows remain attached to physical edges. */
    protected readonly resolvedScrollLeftLabel = computed(() =>
        this.scrollState().rtl ? this.localizedScrollRightLabel() : this.localizedScrollLeftLabel(),
    );
    protected readonly resolvedScrollRightLabel = computed(() =>
        this.scrollState().rtl ? this.localizedScrollLeftLabel() : this.localizedScrollRightLabel(),
    );

    /**
     * Current scroll offset.
     */
    protected readonly scrollLeft = computed(() => {
        return this.scrollState().left;
    });

    /**
     * Maximum scroll offset.
     */
    protected readonly maxScrollLeft = computed(() => {
        return this.scrollState().max;
    });

    /**
     * Whether more content is available to the left.
     */
    protected readonly canScrollLeft = computed(() => {
        return this.scrollLeft() > SCROLL_EPSILON;
    });

    /**
     * Whether more content is available to the right.
     */
    protected readonly canScrollRight = computed(() => {
        return this.maxScrollLeft() - this.scrollLeft() > SCROLL_EPSILON;
    });

    /**
     * Resolved track classes.
     */
    protected readonly resolvedTrackClass = computed(() => {
        return cn(
            'ui-horizontal-scroll__track flex w-max min-w-full flex-nowrap items-center',
            this.trackClass(),
        );
    });

    protected readonly chevronLeftIcon = ChevronLeft;
    protected readonly chevronRightIcon = ChevronRight;

    public constructor() {
        /**
         * Measures after the first browser render. `afterNextRender` skips SSR and prerendering,
         * making DOM reads safe here.
         */
        afterNextRender({
            read: () => {
                this.hasRendered = true;
                this.connectLayoutObservers();
                this.refreshLayout();
            },
        });

        /**
         * Responds to width changes through the shared viewport service.
         */
        effect(() => {
            this.viewport.width();

            if (!this.hasRendered) {
                return;
            }

            this.scheduleLayoutRefresh();
        });

        this.destroyRef.onDestroy(() => {
            this.cancelPendingScrollCorrection();
            this.disconnectLayoutObservers();
        });
    }

    /**
     * Scrolls left.
     */
    protected scrollLeftPage(): void {
        this.scrollByPage('left');
    }

    /**
     * Scrolls right.
     */
    protected scrollRightPage(): void {
        this.scrollByPage('right');
    }

    /**
     * Updates the scroll state from the template's scroll event.
     */
    protected updateScrollStateFromTemplate(): void {
        this.updateScrollState();
    }

    /**
     * Cancels pending correction when the user starts scrolling manually.
     */
    protected cancelPendingScrollCorrection(): void {
        if (this.scrollCorrectionTimer === null) {
            return;
        }

        clearTimeout(this.scrollCorrectionTimer);
        this.scrollCorrectionTimer = null;
    }

    /**
     * Records the start of a pointer gesture.
     *
     * @param event Pointer event from the template.
     */
    protected handlePointerDownFromTemplateEvent(event: PointerEvent): void {
        this.cancelPendingScrollCorrection();

        const scroller = this.getScrollerElement();

        this.pointerDownScrollLeft = scroller?.scrollLeft ?? null;
        this.pointerDownClientX = event.clientX;
    }

    /**
     * Handles clicks and taps through delegation. Selecting a visible edge item gently reveals its
     * neighbor to indicate more content. Skip this adjustment after a drag or swipe because the
     * user already positioned the row.
     *
     * @param event DOM event from the template.
     */
    protected revealClickedItemFromTemplateEvent(event: Event): void {
        if (this.shouldSuppressRevealAfterPointerGesture(event)) {
            return;
        }

        this.revealItemFromTemplateEvent(event);
    }

    /**
     * Detects clicks following a drag or swipe. If either the actual scroll offset or horizontal
     * pointer position changed beyond the threshold since pointerdown, skip the reveal. Even a
     * small adjustment to `scrollLeft` could feel like an unexpected jump.
     *
     * @param event Click to inspect.
     */
    private shouldSuppressRevealAfterPointerGesture(event: Event): boolean {
        const scroller = this.getScrollerElement();

        if (!scroller || this.pointerDownScrollLeft === null) {
            return false;
        }

        const scrollDelta = Math.abs(scroller.scrollLeft - this.pointerDownScrollLeft);
        const pointerDelta =
            event instanceof MouseEvent && this.pointerDownClientX !== null
                ? Math.abs(event.clientX - this.pointerDownClientX)
                : 0;

        this.pointerDownScrollLeft = null;
        this.pointerDownClientX = null;

        return (
            scrollDelta > CLICK_REVEAL_DRAG_THRESHOLD || pointerDelta > CLICK_REVEAL_DRAG_THRESHOLD
        );
    }

    /**
     * Reveals a focused item through delegation. When the focused item is already visible at an
     * edge, show its neighbor as a hint that the row continues.
     */
    protected revealFocusedItemFromTemplateEvent(event: Event): void {
        this.revealItemFromTemplateEvent(event);
    }

    /**
     * Shares reveal behavior between template handlers.
     *
     * @param event DOM event from the scroller.
     */
    private revealItemFromTemplateEvent(event: Event): void {
        const item = this.getItemFromEventTarget(event.target);
        if (item) {
            this.revealItem(item);
        }
    }

    /**
     * Accepts a general event for strict template checking. Move focus for both live and replayed
     * arrows, leaving nested editors in charge of their own selection.
     */
    protected navigateByKeyboard(event: Event): void {
        if (!this.isKeyboardEvent(event)) {
            return;
        }

        const scroller = this.getScrollerElement();
        if (!scroller || !ownsContainerNavigation(event, scroller)) {
            return;
        }

        const direction = this.getFocusDirectionFromKeyboardEvent(event);

        if (!direction) {
            return;
        }

        preventUiDefault(event);
        this.focusItem(direction, event.target);
    }

    /**
     * Refreshes the entire scroll layout.
     */
    private refreshLayout(): void {
        if (this.destroyRef.destroyed) {
            return;
        }

        this.updateScrollState();
    }

    /**
     * Watches only elements whose dimensions can affect the scroll range.
     */
    private connectLayoutObservers(): void {
        const scroller = this.getScrollerElement();
        const track = this.trackRef()?.nativeElement;

        if (!scroller || !track) {
            return;
        }

        if (typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver(() => {
                this.scheduleLayoutRefresh();
            });
            this.resizeObserver.observe(scroller);
            this.resizeObserver.observe(track);
        }

        if (typeof MutationObserver !== 'undefined') {
            this.contentObserver = new MutationObserver(() => {
                this.scheduleLayoutRefresh();
            });
            this.contentObserver.observe(track, {
                childList: true,
                subtree: true,
                characterData: true,
                attributes: true,
                attributeFilter: ['class', 'style', 'hidden', 'disabled', 'aria-disabled'],
            });
        }
    }

    /**
     * Batches layout changes before reading scroll metrics.
     */
    private scheduleLayoutRefresh(): void {
        if (this.layoutRefreshQueued || this.destroyRef.destroyed) {
            return;
        }

        this.layoutRefreshQueued = true;

        queueMicrotask(() => {
            this.layoutRefreshQueued = false;

            if (this.destroyRef.destroyed) {
                return;
            }

            this.refreshLayout();
        });
    }

    /**
     * Disconnects browser observers when the component is destroyed.
     */
    private disconnectLayoutObservers(): void {
        this.resizeObserver?.disconnect();
        this.resizeObserver = null;

        this.contentObserver?.disconnect();
        this.contentObserver = null;
    }

    /**
     * Recomputes scroll metrics.
     */
    private updateScrollState(): void {
        const scroller = this.getScrollerElement();

        if (!scroller) {
            this.setScrollState(0, 0);
            return;
        }

        const max = this.getMaxScrollLeft(scroller);
        const rtl = this.isRtl(scroller);

        if (max <= SCROLL_EPSILON) {
            this.setScrollState(0, 0, rtl);
            return;
        }

        this.setScrollState(
            Math.round(this.getNormalizedScrollLeft(scroller)),
            Math.round(max),
            rtl,
        );
    }

    /**
     * Updates state only when a value changes.
     */
    private setScrollState(left: number, max: number, rtl = false): void {
        const current = this.scrollState();

        if (current.left === left && current.max === max && current.rtl === rtl) {
            return;
        }

        this.scrollState.set({
            left,
            max,
            rtl,
        });
    }

    /**
     * Scrolls by one page.
     */
    private scrollByPage(direction: UiHorizontalScrollDirection): void {
        const scroller = this.getScrollerElement();

        if (!scroller) {
            return;
        }

        const canMove = direction === 'left' ? this.canScrollLeft() : this.canScrollRight();

        if (!canMove) {
            return;
        }

        this.scrollToLeft(this.getPageScrollTarget(scroller, direction));
    }

    /**
     * Computes the target offset for an arrow press.
     */
    private getPageScrollTarget(
        scroller: HTMLElement,
        direction: UiHorizontalScrollDirection,
    ): number {
        const max = this.getMaxScrollLeft(scroller);
        const current = this.getNormalizedScrollLeft(scroller);
        const pageDistance = Math.max(
            MIN_PAGE_DISTANCE,
            scroller.clientWidth * PAGE_DISTANCE_RATIO,
        );

        const rawTarget = direction === 'right' ? current + pageDistance : current - pageDistance;

        if (direction === 'right' && rawTarget >= max - END_SNAP_DISTANCE) {
            return max;
        }

        if (direction === 'left' && rawTarget <= END_SNAP_DISTANCE) {
            return 0;
        }

        return this.normalizeScrollTarget(
            scroller,
            this.snapScrollTarget(scroller, rawTarget, direction, max),
        );
    }

    /**
     * Finds the nearest card in the requested direction using the same measured coordinates used
     * for sorting.
     */
    private snapScrollTarget(
        scroller: HTMLElement,
        rawTarget: number,
        direction: UiHorizontalScrollDirection,
        max: number,
    ): number {
        const target = this.clamp(rawTarget, 0, max);
        const items = this.getItemsByPosition(scroller);

        if (items.length === 0) {
            return target;
        }

        if (direction === 'right') {
            const nextItem = items.find((item) => {
                return item.left >= target - EDGE_SAFE_PADDING;
            });

            return this.clamp(
                (nextItem?.left ?? max) - EDGE_SAFE_PADDING,
                0,
                max,
            );
        }

        let previousLeft = 0;

        for (const item of items) {
            if (item.left <= target + EDGE_SAFE_PADDING) {
                previousLeft = item.left - EDGE_SAFE_PADDING;
            } else {
                break;
            }
        }

        return this.clamp(previousLeft, 0, max);
    }

    /**
     * Reveals the selected card and, when possible, the neighbor behind the nearest arrow.
     * @param element Focus or click target. Elements outside the managed row are ignored.
     */
    private revealItem(element: HTMLElement): void {
        const scroller = this.getScrollerElement();
        if (!scroller) {
            return;
        }

        const positions = this.getItemsByPosition(scroller);
        const index = positions.findIndex((position) => position.element === element);
        const current = positions[index];
        if (!current) {
            return;
        }

        const viewportLeft = this.getNormalizedScrollLeft(scroller);
        const viewportRight = viewportLeft + scroller.clientWidth;
        const itemRight = current.left + element.offsetWidth;
        const preferred = this.getTargetWithAdjacentItemVisible(
            positions,
            index,
            viewportLeft,
            viewportRight,
            itemRight,
        );

        // Both arrows appear between the endpoints, even when starting at an edge. At either
        // endpoint the corresponding arrow disappears, so zero and the maximum remain valid.
        const maxScroll = this.getMaxScrollLeft(scroller);
        const minimum = this.clamp(itemRight - scroller.clientWidth + EDGE_SAFE_PADDING_WITH_ARROW, 0, maxScroll);
        const maximum = this.clamp(current.left - EDGE_SAFE_PADDING_WITH_ARROW, 0, maxScroll);
        // Keep the leading edge visible when a card exceeds the available space. Snap to the
        // nearest edge only if the card remains visible.
        const targetLeft = minimum > maximum
            ? maximum
            : this.clamp(this.normalizeScrollTarget(scroller, preferred), minimum, maximum);

        if (Math.abs(targetLeft - viewportLeft) <= SCROLL_EPSILON) {
            this.updateScrollState();
            return;
        }

        this.scrollToLeft(targetLeft);
    }

    /**
     * Returns the offset that reveals an adjacent card at the edge, or the current position.
     * @param positions Snapshot ordered physically from left to right regardless of RTL DOM order.
     * @param index Selected card's index in the snapshot.
     * @param viewportLeft Left edge of the visible area.
     * @param viewportRight Right edge of the visible area.
     * @param itemRight Selected card's right edge.
     */
    private getTargetWithAdjacentItemVisible(
        positions: readonly HorizontalScrollItemPosition[],
        index: number,
        viewportLeft: number,
        viewportRight: number,
        itemRight: number,
    ): number {
        const width = viewportRight - viewportLeft;
        const edgeThreshold = Math.max(EDGE_SAFE_PADDING_WITH_ARROW, Math.min(96, width * 0.24));
        const next = positions[index + 1];
        if (next && itemRight >= viewportRight - edgeThreshold) {
            const nextRight = next.left + next.element.offsetWidth;
            if (nextRight > viewportRight - EDGE_SAFE_PADDING_WITH_ARROW) {
                return nextRight - width + EDGE_SAFE_PADDING_WITH_ARROW;
            }
        }

        const current = positions[index];
        const previous = positions[index - 1];
        if (
            previous &&
            current.left <= viewportLeft + edgeThreshold &&
            previous.left < viewportLeft + EDGE_SAFE_PADDING_WITH_ARROW
        ) {
            return previous.left - EDGE_SAFE_PADDING_WITH_ARROW;
        }
        return viewportLeft;
    }

    /**
     * Scrolls to a physical offset while respecting RTL and CSS reduced motion settings.
     * @param targetLeft Left edge after accounting for arrows or page snapping.
     */
    private scrollToLeft(targetLeft: number): void {
        const scroller = this.getScrollerElement();
        if (!scroller) {
            return;
        }
        const left = this.clamp(targetLeft, 0, this.getMaxScrollLeft(scroller));
        scroller.scrollTo({ left: this.toNativeScrollLeft(scroller, left) });
        this.scheduleScrollSettleCheck(left);
    }

    /**
     * Schedules the final check after smooth scrolling.
     */
    private scheduleScrollSettleCheck(targetLeft: number): void {
        this.cancelPendingScrollCorrection();

        this.scrollCorrectionTimer = setTimeout(() => {
            this.scrollCorrectionTimer = null;
            this.correctScrollIfNeeded(targetLeft);
        }, SCROLL_SETTLE_DELAY_MS);
    }

    /**
     * Restores the target if smooth scrolling lands short. After a resize, clamps it to the new
     * physical bounds.
     * @param targetLeft Original target in physical coordinates.
     */
    private correctScrollIfNeeded(targetLeft: number): void {
        const scroller = this.getScrollerElement();

        if (!scroller || this.destroyRef.destroyed) {
            return;
        }

        const left = this.clamp(targetLeft, 0, this.getMaxScrollLeft(scroller));

        if (Math.abs(this.getNormalizedScrollLeft(scroller) - left) > SCROLL_EPSILON) {
            scroller.scrollTo({
                left: this.toNativeScrollLeft(scroller, left),
                behavior: 'auto',
            });
        }

        this.updateScrollState();
    }

    /**
     * Clamps the target and snaps near-edge values to zero or the maximum.
     */
    private normalizeScrollTarget(scroller: HTMLElement, targetLeft: number): number {
        const max = this.getMaxScrollLeft(scroller);
        const left = this.clamp(targetLeft, 0, max);

        if (left <= END_SNAP_DISTANCE) {
            return 0;
        }

        if (max - left <= END_SNAP_DISTANCE) {
            return max;
        }

        return left;
    }

    /**
     * Moves focus between managed items.
     */
    private focusItem(
        direction: UiHorizontalScrollFocusDirection,
        eventTarget: EventTarget | null,
    ): void {
        const items = this.getItems().filter((item) => {
            return !this.isDisabledElement(item) && isUiFocusAvailable(item);
        });

        if (items.length === 0) {
            return;
        }

        const currentItem = this.getItemFromEventTarget(eventTarget);
        const currentIndex = currentItem ? items.indexOf(currentItem) : -1;
        const nextIndex = this.getNextFocusIndex(currentIndex, items.length, direction);
        const nextItem = items[nextIndex];

        if (!nextItem) {
            return;
        }

        // Delegated `focusin` handles new focus synchronously. Pressing Home or End again on the
        // current card produces no new event.
        if (nextItem.ownerDocument.activeElement === nextItem) {
            this.revealItem(nextItem);
            return;
        }
        nextItem.focus({ preventScroll: true });
    }

    /**
     * Computes the next index for keyboard navigation.
     */
    private getNextFocusIndex(
        currentIndex: number,
        length: number,
        direction: UiHorizontalScrollFocusDirection,
    ): number {
        switch (direction) {
            case 'first':
                return 0;

            case 'last':
                return length - 1;

            case 'previous':
                return currentIndex <= 0 ? length - 1 : currentIndex - 1;

            case 'next':
            default:
                return currentIndex < 0 || currentIndex >= length - 1 ? 0 : currentIndex + 1;
        }
    }

    /**
     * Derives the focus direction from a keyboard event.
     */
    private getFocusDirectionFromKeyboardEvent(
        event: KeyboardEvent,
    ): UiHorizontalScrollFocusDirection | null {
        if (event.key === 'Home') {
            return 'first';
        }

        if (event.key === 'End') {
            return 'last';
        }

        if (event.key === 'ArrowLeft') {
            return this.isRtl(this.getScrollerElement()) ? 'next' : 'previous';
        }

        if (event.key === 'ArrowRight') {
            return this.isRtl(this.getScrollerElement()) ? 'previous' : 'next';
        }

        return null;
    }

    /**
     * Looks up the item containing the event target.
     */
    private getItemFromEventTarget(target: EventTarget | null): HTMLElement | null {
        if (target === null || typeof target !== 'object' || !('closest' in target)) {
            return null;
        }

        try {
            return (
                target as {
                    closest: (selector: string) => HTMLElement | null;
                }
            ).closest(this.itemSelector());
        } catch {
            // `itemSelector` is public. An invalid selector disables both `querySelectorAll` and
            // `closest` so native click and focus still work without throwing from an Angular
            // handler.
            return null;
        }
    }

    /**
     * Returns all managed items.
     */
    private getItems(): HTMLElement[] {
        const track = this.trackRef()?.nativeElement;

        if (!track) {
            return [];
        }

        try {
            return Array.from(track.querySelectorAll<HTMLElement>(this.itemSelector()));
        } catch {
            return [];
        }
    }

    /**
     * Checks both `disabled` and `aria-disabled`.
     */
    private isDisabledElement(element: HTMLElement): boolean {
        return element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true';
    }

    /**
     * Narrows a generic event to KeyboardEvent.
     */
    private isKeyboardEvent(event: Event): event is KeyboardEvent {
        return 'key' in event && typeof (event as KeyboardEvent).key === 'string';
    }

    /**
     * Returns the scroll container, or null before it mounts.
     */
    private getScrollerElement(): HTMLDivElement | null {
        return this.scrollerRef()?.nativeElement ?? null;
    }

    /**
     * Maximum scroll offset.
     */
    private getMaxScrollLeft(scroller: HTMLElement): number {
        return Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    }

    /**
     * Uses physical coordinates from zero at the left edge to the maximum at the right. Modern RTL
     * browsers use negative `scrollLeft` and CDK also handles the older inverted model. Clamp
     * Safari's elastic overscroll to keep arrow states stable.
     */
    private getNormalizedScrollLeft(scroller: HTMLElement): number {
        const max = this.getMaxScrollLeft(scroller);
        let left = scroller.scrollLeft;
        if (this.isRtl(scroller)) {
            const axis = getRtlScrollAxisType();
            if (axis === RtlScrollAxisType.NEGATED) left += max;
            if (axis === RtlScrollAxisType.INVERTED) left = max - left;
        }
        return this.clamp(left, 0, max);
    }

    /** Apply the inverse conversion to every `scrollTo` call, including final corrections. */
    private toNativeScrollLeft(scroller: HTMLElement, left: number): number {
        if (!this.isRtl(scroller)) return left;
        const max = this.getMaxScrollLeft(scroller);
        const axis = getRtlScrollAxisType();
        if (axis === RtlScrollAxisType.NEGATED) return left - max;
        if (axis === RtlScrollAxisType.INVERTED) return max - left;
        return left;
    }

    /** Local CSS direction takes precedence over document and application settings. */
    private isRtl(scroller: HTMLElement | null): boolean {
        return (
            !!scroller &&
            scroller.ownerDocument.defaultView?.getComputedStyle(scroller).direction === 'rtl'
        );
    }

    /**
     * Measures each card once per transition. Coordinates account for container borders and
     * scaling, so sorting and neighbor selection require no further DOM reads.
     * @param scroller Native scroll container.
     * @returns Current left-to-right snapshot, including in RTL.
     */
    private getItemsByPosition(scroller: HTMLElement): HorizontalScrollItemPosition[] {
        const bounds = scroller.getBoundingClientRect();
        const scale = scroller.offsetWidth > 0 ? bounds.width / scroller.offsetWidth : 1;
        const safeScale = scale > 0 ? scale : 1;
        const left = this.getNormalizedScrollLeft(scroller) - scroller.clientLeft;
        return this.getItems()
            .map((element) => ({
                element,
                left: (element.getBoundingClientRect().left - bounds.left) / safeScale + left,
            }))
            .sort((first, second) => first.left - second.left);
    }

    /**
     * Clamps a value to the inclusive range between min and max.
     */
    private clamp(value: number, min: number, max: number): number {
        return Math.min(Math.max(value, min), max);
    }
}
