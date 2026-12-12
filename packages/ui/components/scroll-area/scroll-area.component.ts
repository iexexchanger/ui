import { isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    DestroyRef,
    Injector,
    afterNextRender,
    effect,
    PLATFORM_ID,
    booleanAttribute,
    computed,
    inject,
    input,
    numberAttribute,
    signal,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';

import { cn } from '../../utils';
import { getScrollAreaVisibilityState } from './scroll-area-state-machine';
import type {
    UiScrollAreaDirection,
    UiScrollAreaMetrics,
    UiScrollAreaOrientation,
    UiScrollAreaType,
    UiScrollAreaVisibilityState,
} from './scroll-area.types';
import {
    EMPTY_SCROLL_AREA_METRICS,
    clamp,
    getNormalizedScrollLeft,
    normalizePositiveNumber,
    setNormalizedScrollLeft,
} from './scroll-area.utils';
import type { UiScrollAreaViewportComponent } from './scroll-area-viewport.component';

/**
 * Manages a native scroll area and keeps its scrollbars in sync.
 *
 * Stores viewport measurements, controls visibility, exposes the scrollbar and thumb API, and
 * batches measurements with `requestAnimationFrame`. Simple UI timers avoid extra RxJS
 * machinery.
 */
@Component({
    selector: 'ui-scroll-area',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: block;
            position: relative;
        }
    `],
    exportAs: 'uiScrollArea',
    host: {
        'data-slot': 'scroll-area',
        '[attr.dir]': 'dir()',
        '[attr.data-type]': 'type()',
        '[attr.data-hovered]': 'hovered() ? "true" : null',
        '[attr.data-scrolling]': 'scrolling() ? "true" : null',
        '[attr.data-disabled]': 'disabled() ? "true" : null',
        '[class]': 'hostClass()',
        '(pointerenter)': 'onPointerEnter()',
        '(pointerleave)': 'onPointerLeave()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiScrollAreaComponent implements OnDestroy {
    /**
     * Component's DOM element in the current document.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;

    /**
     * Platform ID used to skip DOM operations during SSR.
     */
    private readonly platformId = inject(PLATFORM_ID);

    /**
     * Whether the browser can measure elements.
     */
    private readonly isBrowser = isPlatformBrowser(this.platformId);

    /**
     * Scrollbar visibility mode.
     */
    readonly type = input<UiScrollAreaType>('auto');

    /**
     * Explicit text direction. A `null` value inherits the parent direction.
     */
    readonly dir = input<UiScrollAreaDirection | null>(null);

    /**
     * Reads the parent direction during measurement when `dir` is omitted. The markup continues
     * to inherit the document's native text direction.
     */
    private readonly inheritedDirection = signal<UiScrollAreaDirection>('ltr');
    private readonly destroyRef = inject(DestroyRef);
    private readonly injector = inject(Injector);
    private readonly scrollbarCounts = signal({ vertical: 0, horizontal: 0 });

    /**
     * Delay in milliseconds before hiding the bars after scrolling stops. Zero ends the state
     * on the next task with no additional delay.
     */
    readonly scrollHideDelay = input(600, {
        transform: numberAttribute,
    });

    /**
     * Scrollbar thickness.
     */
    readonly scrollbarSize = input(10, {
        transform: numberAttribute,
    });

    /**
     * Minimum thumb size.
     */
    readonly minThumbSize = input(18, {
        transform: numberAttribute,
    });

    /**
     * Disables custom scrollbars.
     *
     * Native scrolling remains available inside the viewport.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Registered viewport.
     */
    private viewport: UiScrollAreaViewportComponent | null = null;

    /**
     * Viewport measurements.
     */
    private readonly metricsSignal = signal<UiScrollAreaMetrics>(EMPTY_SCROLL_AREA_METRICS);

    /**
     * Whether the pointer is inside the root scroll area.
     */
    protected readonly hovered = signal(false);

    /**
     * Whether the viewport is scrolling.
     */
    protected readonly scrolling = signal(false);

    /**
     * Whether the user is interacting with the scrollbar or thumb.
     */
    private readonly interacting = signal<ReadonlySet<object>>(new Set());

    /**
     * Timer that hides the bars after scrolling.
     */
    private hideScrollbarsTimer: ReturnType<typeof setTimeout> | null = null;

    /**
     * Animation frame ID for a pending viewport measurement.
     */
    private measureFrameId: number | null = null;

    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * CSS classes for the root element.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'relative min-w-0',
            this.className(),
        );
    });

    /**
     * Recalculates logical coordinates after the new `dir` reaches the DOM. The next change or
     * root destruction cancels the pending call. The scheduler batches it with `ResizeObserver`
     * measurements.
     */
    constructor() {
        effect((onCleanup) => {
            this.dir();
            const render = afterNextRender(() => this.requestMeasure(), { injector: this.injector });
            onCleanup(() => render.destroy());
        });
    }

    /**
     * Cancels scheduled measurements and hiding when the root is removed. Clears the viewport
     * reference before any late browser events can arrive.
     */
    public ngOnDestroy(): void {
        this.viewport = null;
        this.clearHideScrollbarsTimer();
        this.cancelScheduledMeasure();
    }

    /**
     * Registers the viewport.
     *
     * @param viewport Native scroll area component.
     */
    public registerViewport(viewport: UiScrollAreaViewportComponent): void {
        this.viewport = viewport;
        this.requestMeasure();
    }

    /**
     * Unregisters the viewport.
     *
     * @param viewport Native scroll area component.
     */
    public unregisterViewport(viewport: UiScrollAreaViewportComponent): void {
        if (this.viewport !== viewport) {
            return;
        }

        this.viewport = null;
        this.metricsSignal.set(EMPTY_SCROLL_AREA_METRICS);
        this.clearHideScrollbarsTimer();
        this.scrolling.set(false);
        this.cancelScheduledMeasure();
    }

    /**
     * Returns the viewport element.
     */
    public getViewportElement(): HTMLElement | null {
        return this.viewport?.getViewportElement() ?? null;
    }

    /**
     * Returns the current measurements.
     */
    public metrics(): UiScrollAreaMetrics {
        return this.metricsSignal();
    }

    /**
     * Returns the scrollbar thickness.
     */
    public getScrollbarSize(): number {
        return normalizePositiveNumber(this.scrollbarSize(), 10);
    }

    /**
     * Returns the minimum thumb size.
     */
    public getMinThumbSize(): number {
        return normalizePositiveNumber(this.minThumbSize(), 18);
    }

    /**
     * Updates the scrollbar's interaction state.
     *
     * @param value Current interaction state.
     */
    public setInteracting(value: boolean, owner: object = this): void {
        this.interacting.update((current) => {
            if (current.has(owner) === value) {
                return current;
            }
            const next = new Set(current);
            if (value) {
                next.add(owner);
            } else {
                next.delete(owner);
            }
            return next;
        });
    }

    /**
     * Returns the explicit or inherited layout direction of the scrollbars. In RTL, the logical
     * offset starts at the right edge of the content.
     */
    public direction(): UiScrollAreaDirection {
        return this.dir() ?? this.inheritedDirection();
    }

    /**
     * Consider only mounted scrollbars. Overflow on an axis without a requested bar must leave
     * no empty corner.
     */
    public registerScrollbar(orientation: UiScrollAreaOrientation): () => void {
        this.scrollbarCounts.update((counts) => ({ ...counts, [orientation]: counts[orientation] + 1 }));
        return () => {
            this.scrollbarCounts.update((counts) => ({ ...counts, [orientation]: Math.max(0, counts[orientation] - 1) }));
        };
    }

    /**
     * Checks whether a scrollbar is visible on the given axis, taking overflow into account.
     * Used to calculate where two bars intersect and how much space the corner occupies.
     */
    public hasScrollbar(orientation: UiScrollAreaOrientation): boolean {
        return !this.disabled() && this.scrollbarCounts()[orientation] > 0 && this.hasOverflow(orientation);
    }

    /**
     * Schedules a measurement with `requestAnimationFrame`.
     */
    public requestMeasure(): void {
        if (this.destroyRef.destroyed) {
            return;
        }
        if (!this.isBrowser) {
            this.metricsSignal.set(EMPTY_SCROLL_AREA_METRICS);
            return;
        }

        if (this.measureFrameId !== null) {
            return;
        }

        const view = this.hostElement.ownerDocument.defaultView;

        if (!view) {
            this.measureNow();
            return;
        }

        this.measureFrameId = view.requestAnimationFrame(() => {
            this.measureFrameId = null;
            this.measureNow();
        });
    }

    /**
     * Measures the viewport immediately.
     */
    public measureNow(): void {
        if (this.destroyRef.destroyed) {
            return;
        }
        if (!this.isBrowser) {
            this.metricsSignal.set(EMPTY_SCROLL_AREA_METRICS);
            return;
        }

        const viewportElement = this.getViewportElement();

        if (!viewportElement) {
            this.metricsSignal.set(EMPTY_SCROLL_AREA_METRICS);
            return;
        }

        const direction = this.hostElement.ownerDocument.defaultView?.getComputedStyle(this.hostElement).direction;
        this.inheritedDirection.set(direction === 'rtl' ? 'rtl' : 'ltr');
        const next: UiScrollAreaMetrics = {
            clientWidth: viewportElement.clientWidth,
            clientHeight: viewportElement.clientHeight,
            scrollWidth: viewportElement.scrollWidth,
            scrollHeight: viewportElement.scrollHeight,
            scrollLeft: getNormalizedScrollLeft(viewportElement, this.direction()),
            scrollTop: clamp(viewportElement.scrollTop, 0, Math.max(0, viewportElement.scrollHeight - viewportElement.clientHeight)),
        };
        const current = this.metricsSignal();
        if (next.clientWidth !== current.clientWidth || next.clientHeight !== current.clientHeight
            || next.scrollWidth !== current.scrollWidth || next.scrollHeight !== current.scrollHeight
            || next.scrollLeft !== current.scrollLeft || next.scrollTop !== current.scrollTop) {
            this.metricsSignal.set(next);
        }
    }

    /**
     * Handles viewport scrolling.
     */
    public handleViewportScroll(): void {
        if (this.destroyRef.destroyed) {
            return;
        }
        this.requestMeasure();
        this.markScrolling();
    }

    /**
     * Scrolls the viewport.
     *
     * @param orientation Scrollbar orientation.
     * @param value Logical offset from the start of the content, in pixels.
     */
    public scrollViewportTo(orientation: UiScrollAreaOrientation, value: number): void {
        const viewportElement = this.getViewportElement();

        if (!viewportElement) {
            return;
        }

        if (!Number.isFinite(value)) {
            return;
        }
        if (orientation === 'vertical') {
            viewportElement.scrollTop = clamp(value, 0, Math.max(0, viewportElement.scrollHeight - viewportElement.clientHeight));
        } else {
            setNormalizedScrollLeft(viewportElement, this.direction(), value);
        }

        this.requestMeasure();
    }

    /**
     * Whether the content overflows.
     *
     * @param orientation Scrollbar orientation.
     */
    public hasOverflow(orientation: UiScrollAreaOrientation): boolean {
        const metrics = this.metrics();

        if (orientation === 'vertical') {
            return metrics.scrollHeight > metrics.clientHeight + 1;
        }

        return metrics.scrollWidth > metrics.clientWidth + 1;
    }

    /**
     * Returns the visibility state of the scrollbar and thumb.
     *
     * @param orientation Scrollbar orientation.
     * @param dragging Whether a drag is in progress.
     */
    public getVisibilityState(
        orientation: UiScrollAreaOrientation,
        dragging = false,
    ): UiScrollAreaVisibilityState {
        if (this.disabled()) {
            return 'hidden';
        }

        return getScrollAreaVisibilityState({
            type: this.type(),
            hasOverflow: this.hasOverflow(orientation),
            hovered: this.hovered(),
            scrolling: this.scrolling(),
            interacting: this.interacting().size > 0 || dragging,
        });
    }

    /**
     * Checks whether the scrollbar should be mounted and take up space.
     *
     * @param orientation Scrollbar orientation.
     * @param forceMount Whether to keep this part mounted when the content fits.
     */
    public shouldMountScrollbar(
        orientation: UiScrollAreaOrientation,
        forceMount: boolean,
    ): boolean {
        return forceMount || this.hasOverflow(orientation);
    }

    /**
     * Whether to display the corner.
     *
     * @param forceMount Keeps this part in the layout even when the content fits.
     */
    public shouldMountCorner(forceMount: boolean): boolean {
        return forceMount || (this.hasScrollbar('vertical') && this.hasScrollbar('horizontal'));
    }

    /**
     * Records when the pointer enters the area for `hover` mode.
     */
    protected onPointerEnter(): void {
        this.hovered.set(true);
    }

    /**
     * Clears hover while keeping the bars visible during an active gesture.
     */
    protected onPointerLeave(): void {
        this.hovered.set(false);
    }

    /**
     * Keeps the bars visible for the configured delay after the last scroll event. Zero is
     * valid. Negative or nonfinite values fall back to 600 ms. Each call cancels the previous
     * timer.
     */
    private markScrolling(): void {
        this.scrolling.set(true);
        this.clearHideScrollbarsTimer();
        const delay = this.scrollHideDelay();
        const normalizedDelay = Number.isFinite(delay) && delay >= 0 ? delay : 600;

        this.hideScrollbarsTimer = setTimeout(() => {
            this.scrolling.set(false);
            this.hideScrollbarsTimer = null;
        }, normalizedDelay);
    }

    /**
     * Clears the timer that hides the bars.
     */
    private clearHideScrollbarsTimer(): void {
        if (!this.hideScrollbarsTimer) {
            return;
        }

        clearTimeout(this.hideScrollbarsTimer);
        this.hideScrollbarsTimer = null;
    }

    /**
     * Cancels the animation frame scheduled for measurement.
     */
    private cancelScheduledMeasure(): void {
        if (this.measureFrameId === null || !this.isBrowser) {
            this.measureFrameId = null;
            return;
        }

        const view = this.hostElement.ownerDocument.defaultView;

        if (view) {
            view.cancelAnimationFrame(this.measureFrameId);
        }

        this.measureFrameId = null;
    }
}
