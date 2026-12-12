import { isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    DestroyRef,
    effect,
    untracked,
    PLATFORM_ID,
    booleanAttribute,
    computed,
    inject,
    input,
    signal,
} from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';

import { cn } from '../../utils';
import { UiScrollAreaComponent } from './scroll-area.component';
import type {
    UiScrollAreaOrientation,
    UiScrollAreaVisibilityState,
} from './scroll-area.types';
import { clamp, getNormalizedScrollLeft } from './scroll-area.utils';

/**
 * Scrollbar with logical coordinates and native pointer capture.
 *
 * Nest the thumb inside the scrollbar.
 *
 * ```html
 * <ui-scroll-area-scrollbar orientation="vertical">
 *     <ui-scroll-area-thumb />
 * </ui-scroll-area-scrollbar>
 * ```
 */
@Component({
    selector: 'ui-scroll-area-scrollbar',
    template: `<ng-content />`,
    styles: [`
        :host {
            position: absolute;
            display: flex;
            touch-action: none;
            user-select: none;
            direction: ltr;
            box-sizing: border-box;
        }
    `],
    exportAs: 'uiScrollAreaScrollbar',
    host: {
        'data-slot': 'scroll-area-scrollbar',
        'aria-hidden': 'true',
        '[attr.data-orientation]': 'orientation()',
        '[attr.data-state]': 'visibilityState()',
        '[attr.data-dragging]': 'dragging() ? "true" : null',
        '[style.display]': 'shouldMount() ? "flex" : "none"',
        '[style.opacity]': 'visibilityState() === "visible" ? "1" : "0"',
        '[style.pointer-events]': 'visibilityState() === "visible" ? "auto" : "none"',
        '[style.width.px]': 'orientation() === "vertical" ? thicknessPx() : null',
        '[style.height.px]': 'orientation() === "horizontal" ? thicknessPx() : null',
        '[style.top.px]': 'orientation() === "vertical" ? 0 : null',
        '[style.bottom.px]': 'orientation() === "vertical" ? cornerOffsetPx() : 0',
        '[style.left.px]': 'leftPositionPx()',
        '[style.right.px]': 'rightPositionPx()',
        '[class]': 'hostClass()',
        '(pointerdown)': 'onTrackPointerDown($event)',
        '(pointermove)': 'dragMove($event)',
        '(pointerup)': 'endDrag($event, hostElement)',
        '(pointercancel)': 'endDrag($event, hostElement)',
        '(lostpointercapture)': 'endDrag($event, hostElement)',
        '(pointerenter)': 'onPointerEnter()',
        '(pointerleave)': 'onPointerLeave()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiScrollAreaScrollbarComponent implements AfterViewInit, OnDestroy {
    /**
     * Root scroll area that owns the shared measurements and scrollbar state.
     */
    protected readonly root = inject(UiScrollAreaComponent);

    /**
     * Component's DOM element in the current document.
     */
    protected readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;

    /**
     * Platform ID used to skip DOM operations during SSR.
     */
    private readonly platformId = inject(PLATFORM_ID);

    /**
     * Whether the browser supports observing size changes.
     */
    private readonly isBrowser = isPlatformBrowser(this.platformId);

    /**
     * Removes the local nonpassive listener that enables scrolling over the bar. The listener
     * is attached to the scrollbar element and scoped to its lifetime.
     */
    private removeWheelListener: (() => void) | null = null;

    /**
     * Scrollbar orientation.
     */
    readonly orientation = input<UiScrollAreaOrientation>('vertical');

    /**
     * Keeps this part in the layout even when the content fits.
     */
    readonly forceMount = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Track length along the main axis.
     */
    private readonly trackLengthPx = signal(0);

    /**
     * Whether the active pointer is dragging the thumb.
     */
    protected readonly dragging = signal(false);

    /**
     * Track hover separately to keep the bar visible. A drag may end inside the track before
     * the browser sends `pointerleave`.
     */
    private readonly hoverOwner = {};

    /**
     * ID of the pointer that owns the active gesture.
     */
    private activePointerId: number | null = null;
    private capturedElement: HTMLElement | null = null;
    private readonly destroyRef = inject(DestroyRef);
    private trackStartInset = 0;

    /**
     * Initial pointer coordinate.
     */
    private dragStartAxisPosition = 0;

    /**
     * Initial scroll offset.
     */
    private dragStartScrollOffset = 0;

    /**
     * Observer for changes to the track size.
     */
    private trackResizeObserver: ResizeObserver | null = null;

    /**
     * Animation frame ID for a pending track measurement.
     */
    private trackMeasureFrameId: number | null = null;

    /**
     * Original classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Visibility based on mode, overflow, and the active gesture.
     */
    protected readonly visibilityState = computed<UiScrollAreaVisibilityState>(() => {
        return this.root.getVisibilityState(this.orientation(), this.dragging());
    });

    /**
     * Whether the scrollbar should be mounted and take up space in the layout.
     */
    protected readonly shouldMount = computed<boolean>(() => {
        return this.root.shouldMountScrollbar(this.orientation(), this.forceMount());
    });

    /**
     * Scrollbar thickness.
     */
    protected readonly thicknessPx = computed<number>(() => {
        return this.root.getScrollbarSize();
    });

    /**
     * Space reserved for the corner.
     */
    protected readonly cornerOffsetPx = computed<number>(() => {
        if (this.orientation() === 'vertical') {
            return this.root.hasScrollbar('horizontal') ? this.thicknessPx() : 0;
        }

        return 0;
    });

    /**
     * Left inset for the vertical scrollbar in RTL.
     */
    protected readonly leftPositionPx = computed<number | null>(() => {
        if (this.orientation() === 'horizontal') {
            return this.root.direction() === 'rtl' && this.root.hasScrollbar('vertical') ? this.thicknessPx() : 0;
        }

        return this.root.direction() === 'rtl' ? 0 : null;
    });

    /**
     * Right inset for the vertical scrollbar in LTR.
     */
    protected readonly rightPositionPx = computed<number | null>(() => {
        if (this.orientation() === 'horizontal') {
            return this.root.direction() === 'ltr' && this.root.hasScrollbar('vertical') ? this.thicknessPx() : 0;
        }

        return this.root.direction() === 'ltr' ? 0 : null;
    });

    /**
     * Thumb size.
     */
    private readonly thumbSizePx = computed<number>(() => {
        const metrics = this.root.metrics();
        const trackLength = this.trackLengthPx();

        if (trackLength <= 0) {
            return 0;
        }

        if (this.orientation() === 'vertical') {
            if (!this.root.hasOverflow('vertical')) {
                return 0;
            }

            const ratio = metrics.clientHeight / metrics.scrollHeight;

            return clamp(
                Math.floor(trackLength * ratio),
                this.root.getMinThumbSize(),
                trackLength,
            );
        }

        if (!this.root.hasOverflow('horizontal')) {
            return 0;
        }

        const ratio = metrics.clientWidth / metrics.scrollWidth;

        return clamp(
            Math.floor(trackLength * ratio),
            this.root.getMinThumbSize(),
            trackLength,
        );
    });

    /**
     * Thumb offset.
     */
    private readonly thumbOffsetPx = computed<number>(() => {
        const metrics = this.root.metrics();
        const trackLength = this.trackLengthPx();
        const thumbSize = this.thumbSizePx();

        if (trackLength <= 0 || thumbSize <= 0) {
            return 0;
        }

        const thumbTravel = trackLength - thumbSize;

        if (thumbTravel <= 0) {
            return 0;
        }

        if (this.orientation() === 'vertical') {
            const maxScroll = metrics.scrollHeight - metrics.clientHeight;

            if (maxScroll <= 0) {
                return 0;
            }

            return (metrics.scrollTop / maxScroll) * thumbTravel;
        }

        const maxScroll = metrics.scrollWidth - metrics.clientWidth;

        if (maxScroll <= 0) {
            return 0;
        }

        const logicalOffset = (metrics.scrollLeft / maxScroll) * thumbTravel;

        return this.root.direction() === 'rtl'
            ? thumbTravel - logicalOffset
            : logicalOffset;
    });

    /**
     * Custom classes extend or override the base styles.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'transition-opacity duration-150 ease-out motion-reduce:transition-none',
            this.orientation() === 'vertical'
                ? this.root.direction() === 'rtl'
                    ? 'h-auto flex-col border-r border-r-transparent p-px'
                    : 'h-auto flex-col border-l border-l-transparent p-px'
                : 'w-auto flex-row border-t border-t-transparent p-px',
            this.className(),
        );
    });

    /**
     * Registers the scrollbar orientation and stops any active gesture when disabled. Cleans up
     * the registration before the effect reruns and on destruction.
     */
    constructor() {
        effect((onCleanup) => {
            const orientation = this.orientation();
            onCleanup(untracked(() => this.root.registerScrollbar(orientation)));
            untracked(() => this.resetInteraction());
        });
        effect(() => {
            const disabled = this.root.disabled();
            const overflow = this.root.hasOverflow(this.orientation());
            if (disabled || !overflow) {
                untracked(() => this.resetInteraction());
            }
        });
    }

    /**
     * Attaches the wheel listener and measures the track on mount and resize. Wheel scrolling
     * over the bar works even in browsers without `ResizeObserver`.
     */
    public ngAfterViewInit(): void {
        this.scheduleTrackMeasure();
        if (!this.isBrowser) {
            return;
        }

        const wheel = (event: WheelEvent): void => this.handleWheel(event);
        this.hostElement.addEventListener('wheel', wheel, { passive: false });
        this.removeWheelListener = () => this.hostElement.removeEventListener('wheel', wheel);

        const view = this.hostElement.ownerDocument.defaultView;
        if (!view?.ResizeObserver) {
            return;
        }
        const observer: ResizeObserver = new view.ResizeObserver(() => {
            this.scheduleTrackMeasure();
        });

        observer.observe(this.hostElement);
        this.trackResizeObserver = observer;
    }

    /**
     * Cancels pending measurements, stops observation, and releases pointer capture. Removing
     * the scrollbar mid-gesture also clears the root's dragging state.
     */
    public ngOnDestroy(): void {
        this.removeWheelListener?.();
        this.removeWheelListener = null;
        this.trackResizeObserver?.disconnect();
        this.trackResizeObserver = null;

        this.cancelScheduledTrackMeasure();
        this.resetInteraction();
    }

    /**
     * Forwards wheel input from the track or thumb to the associated native scroll area.
     *
     * The bar is a sibling of the scroll area, so the browser cannot scroll it automatically.
     * Convert wheel deltas to logical coordinates, including RTL. Leave boundary events for the
     * parent page and Ctrl+wheel for browser zoom.
     */
    private handleWheel(event: WheelEvent): void {
        if (event.defaultPrevented || event.ctrlKey || this.root.disabled() || this.visibilityState() !== 'visible') {
            return;
        }

        const viewport = this.root.getViewportElement();
        if (!viewport) {
            return;
        }
        const horizontal = this.orientation() === 'horizontal';
        const delta = this.wheelDeltaInPixels(event, viewport, horizontal);
        if (!Number.isFinite(delta) || delta === 0) {
            return;
        }

        const direction = this.root.direction();
        const maximum = Math.max(0, horizontal
            ? viewport.scrollWidth - viewport.clientWidth
            : viewport.scrollHeight - viewport.clientHeight);
        const current = horizontal
            ? getNormalizedScrollLeft(viewport, direction)
            : clamp(viewport.scrollTop, 0, maximum);
        const logicalDelta = horizontal && direction === 'rtl' ? -delta : delta;
        const next = clamp(current + logicalDelta, 0, maximum);
        if (next === current) {
            return;
        }

        event.preventDefault();
        this.root.scrollViewportTo(this.orientation(), next);
        this.root.handleViewportScroll();
    }

    /**
     * Converts wheel deltas to pixels without taking measurements for standard trackpad input.
     * Line mode uses the content's line height and page mode uses the viewport size to preserve
     * the expected scroll distance across browsers.
     */
    private wheelDeltaInPixels(event: WheelEvent, viewport: HTMLElement, horizontal: boolean): number {
        const delta = horizontal ? event.deltaX : event.deltaY;
        if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
            return delta * (horizontal ? viewport.clientWidth : viewport.clientHeight);
        }
        if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
            const style = viewport.ownerDocument.defaultView?.getComputedStyle(viewport);
            const lineHeight = Number.parseFloat(style?.lineHeight ?? '');
            return delta * (Number.isFinite(lineHeight) && lineHeight > 0 ? lineHeight : 16);
        }
        return delta;
    }

    /**
     * Returns the thumb size.
     */
    public getThumbSize(): number {
        return this.thumbSizePx();
    }

    /**
     * Returns the thumb transform.
     */
    public getThumbTransform(): string {
        const offset = this.thumbOffsetPx();

        if (this.orientation() === 'vertical') {
            return `translate3d(0, ${offset}px, 0)`;
        }

        return `translate3d(${offset}px, 0, 0)`;
    }

    /**
     * Returns the thumb state.
     */
    public getThumbState(): UiScrollAreaVisibilityState {
        return this.visibilityState();
    }

    /**
     * Starts dragging the thumb.
     *
     * @param event Native pointer event.
     * @param thumbElement Element that captures the pointer.
     */
    public startDrag(event: PointerEvent, thumbElement: HTMLElement): void {
        if (event.button !== 0 || this.root.disabled() || this.activePointerId !== null) {
            return;
        }
        this.root.measureNow();
        const viewport = this.root.getViewportElement();
        if (!viewport || !this.root.hasOverflow(this.orientation())) {
            return;
        }
        this.measureTrackNow();
        this.captureDrag(event, thumbElement, viewport);
    }

    /**
     * Anchors the gesture to the measured track and actual viewport offset. When the user
     * clicks the track, the starting offset already includes the jump to the pointer position.
     * @param event Primary button event that starts the gesture.
     * @param target Element that holds pointer capture until the gesture ends.
     * @param viewport Scrollable element with its current native coordinates.
     */
    private captureDrag(event: PointerEvent, target: HTMLElement, viewport: HTMLElement): void {
        event.preventDefault();
        event.stopPropagation();
        this.dragging.set(true);
        this.root.setInteracting(true, this);
        this.activePointerId = event.pointerId;
        this.dragStartAxisPosition = this.getAxisPosition(event);

        this.dragStartScrollOffset = this.orientation() === 'vertical'
            ? viewport.scrollTop
            : getNormalizedScrollLeft(viewport, this.root.direction());

        this.capturedElement = target;
        target.setPointerCapture?.(event.pointerId);
    }

    /**
     * Updates the thumb position during a drag.
     *
     * @param event Native pointer event.
     */
    public dragMove(event: PointerEvent): void {
        if (!this.isActivePointer(event)) {
            return;
        }

        const metrics = this.root.metrics();
        const thumbSize = this.thumbSizePx();
        const trackLength = this.trackLengthPx();

        if (thumbSize <= 0 || trackLength <= 0) {
            return;
        }

        const thumbTravel = trackLength - thumbSize;

        if (thumbTravel <= 0) {
            return;
        }

        const maxScroll = this.orientation() === 'vertical'
            ? metrics.scrollHeight - metrics.clientHeight
            : metrics.scrollWidth - metrics.clientWidth;

        if (maxScroll <= 0) {
            return;
        }

        let pointerDelta = this.getAxisPosition(event) - this.dragStartAxisPosition;

        if (this.orientation() === 'horizontal' && this.root.direction() === 'rtl') {
            pointerDelta = -pointerDelta;
        }

        const scrollRatio = maxScroll / thumbTravel;
        const nextScrollOffset = this.dragStartScrollOffset + (pointerDelta * scrollRatio);

        this.root.scrollViewportTo(this.orientation(), nextScrollOffset);
    }

    /**
     * Ends the drag.
     *
     * @param event Native pointer event.
     * @param thumbElement Element that captures the pointer.
     */
    public endDrag(event: PointerEvent, _thumbElement: HTMLElement): void {
        if (!this.isActivePointer(event)) {
            return;
        }

        this.stopDrag();
    }

    /**
     * Keeps the scrollbar visible while the pointer hovers over it.
     */
    protected onPointerEnter(): void {
        this.root.setInteracting(true, this.hoverOwner);
    }

    /**
     * Clears hover when the pointer leaves. A captured gesture keeps the bar visible until
     * release or cancellation.
     */
    protected onPointerLeave(): void {
        this.root.setInteracting(false, this.hoverOwner);
    }

    /**
     * Moves the thumb to the pressed point and lets the user continue dragging. In RTL, invert
     * the coordinate exactly once before converting it to a scroll offset.
     *
     * @param event Native pointer event.
     */
    protected onTrackPointerDown(event: PointerEvent): void {
        if (event.button !== 0 || this.activePointerId !== null || this.root.disabled()) {
            return;
        }

        const target = event.target;

        if (target instanceof Element && target.closest('[data-slot="scroll-area-thumb"]')) {
            return;
        }

        this.root.measureNow();
        const viewport = this.root.getViewportElement();
        if (!viewport || this.visibilityState() === 'hidden') {
            return;
        }
        const trackRect = this.hostElement.getBoundingClientRect();
        this.measureTrackNow(trackRect);
        const thumbSize = this.thumbSizePx();
        const trackLength = this.trackLengthPx();

        if (thumbSize <= 0 || trackLength <= 0) {
            return;
        }

        const pointerOffset = this.orientation() === 'vertical'
            ? event.clientY - trackRect.top - this.trackStartInset
            : event.clientX - trackRect.left - this.trackStartInset;

        let desiredThumbOffset = pointerOffset - (thumbSize / 2);

        if (this.orientation() === 'horizontal' && this.root.direction() === 'rtl') {
            desiredThumbOffset = trackLength - thumbSize - desiredThumbOffset;
        }

        desiredThumbOffset = clamp(desiredThumbOffset, 0, trackLength - thumbSize);
        this.scrollViewportFromThumbOffset(desiredThumbOffset);
        this.captureDrag(event, this.hostElement, viewport);
    }

    /**
     * Schedules a track measurement.
     */
    private scheduleTrackMeasure(): void {
        if (!this.isBrowser || this.destroyRef.destroyed) {
            return;
        }

        if (this.trackMeasureFrameId !== null) {
            return;
        }

        const view = this.hostElement.ownerDocument.defaultView;

        if (!view) {
            return;
        }

        this.trackMeasureFrameId = view.requestAnimationFrame(() => {
            this.trackMeasureFrameId = null;
            this.measureTrackNow();
        });
    }

    /**
     * Computes the usable track length, excluding borders and padding.
     * @param rect Current bounding rectangle, read on pointer down or during measurement.
     */
    private measureTrackNow(rect: DOMRect = this.hostElement.getBoundingClientRect()): void {
        const style = this.hostElement.ownerDocument.defaultView?.getComputedStyle(this.hostElement);
        if (!style) {
            return;
        }
        const vertical = this.orientation() === 'vertical';
        const start = vertical
            ? parseFloat(style.paddingTop) + parseFloat(style.borderTopWidth)
            : parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth);
        const end = vertical
            ? parseFloat(style.paddingBottom) + parseFloat(style.borderBottomWidth)
            : parseFloat(style.paddingRight) + parseFloat(style.borderRightWidth);
        this.trackStartInset = Number.isFinite(start) ? start : 0;
        const endInset = Number.isFinite(end) ? end : 0;
        this.trackLengthPx.set(Math.max(0, (vertical ? rect.height : rect.width) - this.trackStartInset - endInset));
    }

    /**
     * Cancels the pending animation frame for track measurement.
     */
    private cancelScheduledTrackMeasure(): void {
        if (this.trackMeasureFrameId === null || !this.isBrowser) {
            this.trackMeasureFrameId = null;
            return;
        }

        const view = this.hostElement.ownerDocument.defaultView;

        if (view) {
            view.cancelAnimationFrame(this.trackMeasureFrameId);
        }

        this.trackMeasureFrameId = null;
    }

    /**
     * Checks whether the event belongs to the active pointer.
     *
     * @param event Native pointer event.
     */
    private isActivePointer(event: PointerEvent): boolean {
        return this.dragging() && this.activePointerId === event.pointerId;
    }

    /**
     * Ends the drag.
     */
    private stopDrag(): void {
        const element = this.capturedElement;
        const pointerId = this.activePointerId;
        this.activePointerId = null;
        this.capturedElement = null;
        this.dragging.set(false);
        this.root.setInteracting(false, this);
        if (pointerId !== null && element?.hasPointerCapture?.(pointerId)) {
            element.releasePointerCapture(pointerId);
        }
    }

    /**
     * Clear both hover and drag state when the bar disappears or changes axes. The browser may
     * skip `pointerleave` after the element is removed.
     */
    private resetInteraction(): void {
        this.root.setInteracting(false, this.hoverOwner);
        this.stopDrag();
    }

    /**
     * Pointer coordinate along the main axis.
     *
     * @param event Native pointer event.
     */
    private getAxisPosition(event: PointerEvent): number {
        return this.orientation() === 'vertical'
            ? event.clientY
            : event.clientX;
    }

    /**
     * Scrolls the viewport to match the thumb offset.
     *
     * @param thumbOffset Thumb offset.
     */
    private scrollViewportFromThumbOffset(thumbOffset: number): void {
        const metrics = this.root.metrics();
        const thumbSize = this.thumbSizePx();
        const trackLength = this.trackLengthPx();

        if (thumbSize <= 0 || trackLength <= 0) {
            return;
        }

        const thumbTravel = trackLength - thumbSize;

        if (thumbTravel <= 0) {
            return;
        }

        const maxScroll = this.orientation() === 'vertical'
            ? metrics.scrollHeight - metrics.clientHeight
            : metrics.scrollWidth - metrics.clientWidth;

        if (maxScroll <= 0) {
            return;
        }

        const progress = thumbOffset / thumbTravel;

        this.root.scrollViewportTo(this.orientation(), progress * maxScroll);
    }
}
