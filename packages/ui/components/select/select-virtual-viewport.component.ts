import { isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    ChangeDetectorRef,
    Component,
    DestroyRef,
    ElementRef,
    PLATFORM_ID,
    afterRenderEffect,
    computed,
    inject,
    output,
    signal,
    untracked,
    viewChild,
} from '@angular/core';
import {
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
    CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { UiSelectItemComponent } from './select-item.component';
import { UiSelectComponent } from './select.component';
import type { UiSelectVirtualController, UiSelectVirtualOption } from './select.types';
import type { UiListDensity } from '../../utils/list-density';

const FALLBACK_ROW_PITCH: Readonly<Record<UiListDensity, number>> = {
    compact: 28,
    default: 38,
    comfortable: 48,
};

/**
 * Tracks the latest scroll request. A new revision cancels any pending focus change.
 */
interface VirtualScrollRequest {
    readonly id: string;
    readonly focus: boolean;
    /**
     * Focus owner when the request started. A later explicit focus change takes precedence.
     */
    readonly focusOrigin: Element | null;
    readonly revision: number;
}

/**
 * Skips redundant measurements while detecting data changes that preserve the array length.
 */
interface ViewportGeometry {
    readonly height: number;
    readonly width: number;
    readonly pitch: number;
    readonly options: readonly UiSelectVirtualOption[];
    /**
     * Offset from the last settled layout before the browser clamps it on resize.
     */
    readonly scrollOffset: number;
}

/**
 * Renders a bounded window of a data-backed select. Rows have a fixed height, and the row stride
 * includes the gap for the current density. Only the CDK viewport scrolls. The portal's flex
 * container limits its height. Focus stays on the listbox when rows are recycled. The parent select
 * owns search, form value, and the logical highlight.
 *
 * @internal Created by Select Content and omitted from the public entry point.
 */
@Component({
    selector: 'ui-select-virtual-viewport',
    imports: [
        CdkVirtualScrollViewport,
        CdkFixedSizeVirtualScroll,
        CdkVirtualForOf,
        UiSelectItemComponent,
    ],
    template: `
        <span #rowProbe class="ui-select-virtual-row-probe" aria-hidden="true"></span>
        <cdk-virtual-scroll-viewport
            #viewport
            data-slot="select-list"
            class="ui-select-virtual-list"
            role="listbox"
            tabindex="-1"
            [id]="select.getContentId()"
            [attr.aria-labelledby]="select.getTriggerId()"
            [attr.aria-multiselectable]="select.multiple() ? 'true' : null"
            [attr.aria-activedescendant]="select.getActiveDescendantId()"
            [itemSize]="rowPitch()"
            [minBufferPx]="rowPitch() * 4"
            [maxBufferPx]="rowPitch() * 8"
            [style.height]="viewportHeight()"
            (scroll)="onViewportScroll()"
            (wheel)="onUserScrollIntent()"
            (touchstart)="onUserScrollIntent()"
        >
            <div
                *cdkVirtualFor="
                    let option of options();
                    let index = index;
                    trackBy: trackOption;
                    templateCacheSize: 0
                "
                class="ui-select-virtual-row"
                [style.height.px]="rowPitch()"
            >
                <ui-select-item
                    [optionId]="option.id"
                    [optionPosition]="index + 1"
                    [optionSetSize]="options().length"
                    [value]="option.value"
                    [label]="option.label"
                    [disabled]="option.disabled === true"
                >
                    {{ option.label }}
                </ui-select-item>
            </div>
        </cdk-virtual-scroll-viewport>
    `,
    styles: `
        :host {
            position: relative;
            display: flex;
            min-width: 0;
            min-height: 0;
            max-height: 100%;
            flex-direction: column;
            flex-shrink: 1;
            padding: var(--ui-list-padding, 0.375rem);
        }
        .ui-select-virtual-row-probe {
            position: absolute;
            width: 1px;
            height: calc(var(--ui-option-height, 2.25rem) + var(--ui-list-gap, 0.125rem));
            visibility: hidden;
            pointer-events: none;
        }
        .ui-select-virtual-list {
            width: 100%;
            min-height: 0;
            max-height: 100%;
            flex-shrink: 1;
            overscroll-behavior: contain;
            scrollbar-width: none;
            scroll-padding-block: 1.5rem;
            outline: none;
        }
        .ui-select-virtual-list::-webkit-scrollbar {
            display: none;
        }
        .ui-select-virtual-row {
            box-sizing: border-box;
            padding-bottom: var(--ui-list-gap, 0.125rem);
            overflow: clip;
        }
        .ui-select-virtual-row > ui-select-item {
            height: var(--ui-option-height, 2.25rem);
            overflow: clip;
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectVirtualViewportComponent implements UiSelectVirtualController {
    /**
     * Notifies the outer panel when scrolling or CDK layout changes. Content uses the notification
     * to update its scroll buttons.
     */
    readonly scrolled = output<void>();
    protected readonly select = inject(UiSelectComponent);
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly destroyRef = inject(DestroyRef);
    private readonly changeDetector = inject(ChangeDetectorRef);
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly viewport = viewChild(CdkVirtualScrollViewport);
    private readonly rowProbe = viewChild<ElementRef<HTMLElement>>('rowProbe');
    protected readonly options = computed(() => this.select.getVirtualOptions());
    protected readonly rowPitch = signal(38);
    protected readonly viewportHeight = computed(
        () => `min(20rem, ${this.options().length * this.rowPitch()}px)`,
    );
    private readonly optionIndices = computed(
        () => new Map(this.options().map((option, index): [string, number] => [option.id, index])),
    );
    private readonly request = signal<VirtualScrollRequest | null>(null);
    private readonly renderRevision = signal(0);
    private requestRevision = 0;
    private issuedRevision = 0;
    private frame: number | null = null;
    private retryFrame: number | null = null;
    private confirmationFrame: number | null = null;
    private confirmedRevision = 0;
    private retryAttempts = 0;
    private geometry: ViewportGeometry | null = null;

    /**
     * Connects the instance to CDK, observes available height, and waits for rendering. Browser
     * resources live only as long as the open viewport.
     */
    constructor() {
        afterRenderEffect((onCleanup) => {
            const viewport = this.viewport();
            const probe = this.rowProbe()?.nativeElement;
            const view = this.host.ownerDocument.defaultView;
            if (!this.browser || !viewport || !probe || !view) return;
            const unregister = untracked(() => this.select.registerVirtualController(this));
            const rendered = viewport.renderedRangeStream.subscribe(() => {
                this.renderRevision.update((revision) => revision + 1);
            });
            const observer =
                typeof view.ResizeObserver === 'function'
                    ? new view.ResizeObserver(() => this.scheduleMeasurement())
                    : null;
            observer?.observe(viewport.elementRef.nativeElement);
            observer?.observe(probe);
            onCleanup(() => {
                unregister();
                rendered.unsubscribe();
                observer?.disconnect();
                if (this.frame !== null) view.cancelAnimationFrame(this.frame);
                this.cancelRequestFrames();
                this.frame = null;
                this.geometry = null;
            });
            untracked(() => this.measure());
        });
        afterRenderEffect(() => {
            this.options();
            this.select.density();
            if (this.browser) untracked(() => this.measure());
        });
        afterRenderEffect(() => {
            const highlighted = this.select.getHighlightedItemId();
            this.options();
            const open = this.select.isOpen();
            if (this.browser && open && highlighted && this.optionIndices().has(highlighted)) {
                // Ignore range changes here. Manual scrolling must not snap back to a highlighted
                // option outside the viewport.
                untracked(() => this.scrollToItem(highlighted, false));
            }
        });
        afterRenderEffect(() => {
            const request = this.request();
            this.renderRevision();
            this.options();
            this.select.getActiveDescendantId();
            if (request && this.browser) untracked(() => this.fulfillRequest(request));
        });
        afterRenderEffect(() => {
            this.renderRevision();
            this.options();
            if (this.browser && this.viewport()) untracked(() => this.scrolled.emit());
        });
        this.destroyRef.onDestroy(() => {
            this.requestRevision += 1;
            this.request.set(null);
        });
    }

    /**
     * Preserves row identity when options are filtered or reordered.
     * @param index Logical position in the full filtered CDK array.
     * @param option Option metadata with a unique value.
     * @returns Stable key for the reusable view.
     */
    protected readonly trackOption = (_index: number, option: UiSelectVirtualOption): string =>
        option.value;

    /**
     * Requests that the option scroll into view, superseding any earlier request. Focus moves to
     * the viewport only after the row appears. Use `focus=false` to leave focus on the search field
     * or another target.
     *
     * @param id Stable ID from the complete option model.
     * @param focus Whether to focus the listbox after rendering.
     */
    scrollToItem(id: string, focus: boolean): void {
        if (this.destroyRef.destroyed || !this.browser) return;
        this.cancelRequestFrames();
        this.retryAttempts = 0;
        const pending = this.request();
        const requestedFocus = focus || (pending?.id === id && pending.focus);
        const focusOrigin = focus
            ? this.host.ownerDocument.activeElement
            : pending?.id === id
              ? pending.focusOrigin
              : null;
        this.request.set({
            id,
            focus: requestedFocus,
            focusOrigin,
            revision: ++this.requestRevision,
        });
        // Other after-render callbacks can invoke this controller. Reading a signal in
        // `afterRenderEffect` alone does not guarantee another zoneless render.
        this.changeDetector.markForCheck();
    }

    /**
     * Records manual and programmatic scrolls against the settled layout. A CSS resize can make the
     * browser clamp the old spacer before ResizeObserver runs. Keep the previous viewport snapshot
     * in that case. Notify the external buttons of every change to the scroll position.
     */
    protected onViewportScroll(): void {
        this.captureScrollOffset();
        this.scrolled.emit();
    }

    /**
     * Hands control to wheel or touch input before `scrollTop` changes. A pending keyboard request
     * must not snap back to the highlight once manual scrolling begins.
     */
    protected onUserScrollIntent(): void {
        if (!this.request()) return;
        this.requestRevision += 1;
        this.request.set(null);
        this.cancelRequestFrames();
    }

    /**
     * Records the offset only for settled geometry. Save programmatic scrolls immediately because
     * the browser may deliver the scroll event after the rem size changes.
     */
    private captureScrollOffset(): void {
        const viewport = this.viewport();
        const geometry = this.geometry;
        const element = viewport?.elementRef.nativeElement;
        if (
            viewport &&
            element &&
            geometry &&
            element.clientHeight === geometry.height &&
            element.clientWidth === geometry.width &&
            this.rowPitch() === geometry.pitch
        ) {
            this.geometry = { ...geometry, scrollOffset: viewport.measureScrollOffset('top') };
        }
    }

    /**
     * Coalesces ResizeObserver callbacks into a single measurement per frame.
     */
    private scheduleMeasurement(): void {
        const view = this.host.ownerDocument.defaultView;
        if (!view || this.frame !== null || this.destroyRef.destroyed) return;
        this.frame = view.requestAnimationFrame(() => {
            this.frame = null;
            this.measure();
        });
    }

    /**
     * Reads the row stride in untransformed CSS pixels and updates CDK only when it changes. The
     * panel scales during entry, so `getBoundingClientRect` would distort the result. Recalculate
     * pending navigation even if its row was outside the old viewport.
     */
    private measure(): void {
        const viewport = this.viewport();
        const probe = this.rowProbe()?.nativeElement;
        const view = this.host.ownerDocument.defaultView;
        if (!viewport || !probe || !view || this.destroyRef.destroyed) return;
        const measuredPitch = Number.parseFloat(view.getComputedStyle(probe).height);
        const pitch =
            Number.isFinite(measuredPitch) && measuredPitch > 0
                ? measuredPitch
                : FALLBACK_ROW_PITCH[this.select.density()];
        if (this.rowPitch() !== pitch) this.rowPitch.set(pitch);
        const element = viewport.elementRef.nativeElement;
        const next: ViewportGeometry = {
            height: element.clientHeight,
            width: element.clientWidth,
            pitch,
            options: this.options(),
            scrollOffset: viewport.measureScrollOffset('top'),
        };
        const previous = this.geometry;
        if (
            previous &&
            previous.height === next.height &&
            previous.width === next.width &&
            previous.pitch === next.pitch &&
            previous.options === next.options
        )
            return;
        const preserveVisible =
            previous && previous.options === next.options
                ? this.visibleHighlightBeforeResize(viewport, previous)
                : null;
        this.geometry = next;
        viewport.checkViewportSize();
        this.scrolled.emit();
        if (this.request()) {
            this.cancelRequestFrames();
            this.issuedRevision = 0;
            this.renderRevision.update((revision) => revision + 1);
            this.changeDetector.markForCheck();
        } else if (preserveVisible !== null) {
            this.scrollToItem(preserveVisible, false);
        }
    }

    /**
     * Keeps the active row visible across resize or density changes only while the viewport owns
     * focus. Use a single snapshot of the previous viewport because a larger rem size may already
     * have clamped the offset. Manual scrolling updates the snapshot first, so an offscreen
     * highlight stays offscreen.
     *
     * @param viewport Current scroll container.
     * @param previous Geometry before the height or CSS row stride changed.
     * @returns The previously visible highlighted ID, if it should be restored.
     */
    private visibleHighlightBeforeResize(
        viewport: CdkVirtualScrollViewport,
        previous: ViewportGeometry,
    ): string | null {
        const element = viewport.elementRef.nativeElement;
        const active = element.ownerDocument.activeElement;
        const panel = this.host.closest('[data-ui-select-overlay]');
        const ownSearch =
            this.select.isSearchable() &&
            panel?.querySelector('[data-ui-select-search-input]') === active;
        if (!element.contains(active) && !ownSearch) return null;
        const id = this.select.getHighlightedItemId();
        const index = previous.options.findIndex((option) => option.id === id);
        if (id === null || index === -1) return null;
        const offset = previous.scrollOffset;
        const top = index * previous.pitch;
        const bottom = top + previous.pitch;
        return top < offset + previous.height && bottom > offset ? id : null;
    }

    /**
     * Scrolls once per request, then waits for both the CDK range and a rendered row. Preserve
     * focus if the request is stale, the option was filtered out, or the user moved elsewhere.
     * Check CSS geometry synchronously because ResizeObserver can run after the old range mounts.
     * @param request Latest request captured by this render hook.
     */
    private fulfillRequest(request: VirtualScrollRequest): void {
        const viewport = this.viewport();
        if (!viewport || request.revision !== this.requestRevision) return;
        if (!this.select.isOpen()) {
            this.request.set(null);
            return;
        }
        // CSS may change before ResizeObserver runs. Reconcile geometry first so a mounted row
        // cannot complete the request using the old itemSize and a stale CDK spacer.
        this.measure();
        if (
            request.revision !== this.requestRevision ||
            this.request()?.revision !== request.revision
        )
            return;
        const index = this.optionIndices().get(request.id);
        if (index === undefined) {
            this.request.set(null);
            return;
        }
        const initialRange = viewport.getRenderedRange();
        const element = viewport.elementRef.nativeElement;
        const expectedHeight = Math.max(
            element.clientHeight,
            this.options().length * this.rowPitch(),
        );
        // The new itemSize and CDK range can arrive before the spacer updates. Until layout
        // settles, the old size limits scrollTop and a stale DOM row cannot confirm completion.
        if (
            Math.abs(element.scrollHeight - expectedHeight) > 1 ||
            viewport.getDataLength() !== this.options().length ||
            initialRange.end === initialRange.start
        ) {
            this.retryAfterLayout(request);
            return;
        }
        if (this.issuedRevision !== request.revision) {
            this.issuedRevision = request.revision;
            const offset = viewport.measureScrollOffset('top');
            const size = viewport.getViewportSize();
            const top = index * this.rowPitch();
            const bottom = top + this.rowPitch();
            const topInset = this.scrollAffordanceInset('up');
            const bottomInset = this.scrollAffordanceInset('down');
            const maximum = Math.max(0, this.options().length * this.rowPitch() - size);
            if (top < offset + topInset) {
                viewport.scrollToOffset(Math.max(0, Math.min(maximum, top - topInset)), 'auto');
            } else if (bottom > offset + size - bottomInset) {
                viewport.scrollToOffset(
                    Math.max(0, Math.min(maximum, bottom + bottomInset - size)),
                    'auto',
                );
            }
        }
        const range = viewport.getRenderedRange();
        const option = this.host.ownerDocument.getElementById(request.id);
        if (
            index < range.start ||
            index >= range.end ||
            !option ||
            !element.contains(option) ||
            !this.isOptionVisible(option, element)
        ) {
            this.confirmedRevision = 0;
            this.retryAfterLayout(request);
            return;
        }
        if (this.confirmedRevision !== request.revision) {
            this.confirmAfterFrame(request);
            return;
        }
        const active = element.ownerDocument.activeElement;
        this.captureScrollOffset();
        if (request.focus && active !== element && active === request.focusOrigin) {
            element.focus({ preventScroll: true });
        }
        if (this.request()?.revision === request.revision) this.request.set(null);
    }

    /**
     * Checks the rendered row after CDK applies its transform. The range and row can appear before
     * the wrapper reaches its final offset. Exclude the overlaid scroll indicators from the usable
     * area.
     *
     * @param option Mounted button for the requested option.
     * @param viewport Panel's only scroll container.
     * @returns True if the entire row is visible and clear of the indicators.
     */
    private isOptionVisible(option: HTMLElement, viewport: HTMLElement): boolean {
        const row = option.getBoundingClientRect();
        const area = viewport.getBoundingClientRect();
        if (
            row.width <= 0 ||
            row.height <= 0 ||
            area.height <= 0 ||
            row.top < area.top - 1 ||
            row.bottom > area.bottom + 1
        )
            return false;
        const panel = this.host.closest('[data-ui-select-overlay]');
        const indicators = panel?.querySelectorAll<HTMLElement>(
            '[data-slot="select-scroll-up-button"], [data-slot="select-scroll-down-button"]',
        );
        const view = this.host.ownerDocument.defaultView;
        for (const indicator of indicators ?? []) {
            const bounds = indicator.getBoundingClientRect();
            if (bounds.width <= 0 || bounds.height <= 0) continue;
            const style = view?.getComputedStyle(indicator);
            if (style?.visibility === 'hidden' || style?.display === 'none') continue;
            const width = Math.min(row.right, bounds.right) - Math.max(row.left, bounds.left);
            const height = Math.min(row.bottom, bounds.bottom) - Math.max(row.top, bounds.top);
            if (width > 1 && height > 1) return false;
        }
        return true;
    }

    /**
     * Confirms visibility on the next layout frame while the request is pending. WebKit may deliver
     * a native scroll after the row first appears. Recheck with fresh geometry and the same retry
     * limit.
     *
     * @param request Current request, canceled by new input or destruction.
     */
    private confirmAfterFrame(request: VirtualScrollRequest): void {
        const view = this.host.ownerDocument.defaultView;
        if (!view || this.confirmationFrame !== null || this.destroyRef.destroyed) return;
        this.confirmationFrame = view.requestAnimationFrame(() => {
            this.confirmationFrame = null;
            if (this.destroyRef.destroyed || this.request()?.revision !== request.revision) return;
            this.confirmedRevision = request.revision;
            this.renderRevision.update((revision) => revision + 1);
            this.changeDetector.markForCheck();
        });
    }

    /**
     * Cancels both scheduled navigation frames and their pending confirmation on a new request,
     * manual scroll, layout change, or teardown.
     */
    private cancelRequestFrames(): void {
        const view = this.host.ownerDocument.defaultView;
        if (this.retryFrame !== null) view?.cancelAnimationFrame(this.retryFrame);
        if (this.confirmationFrame !== null) view?.cancelAnimationFrame(this.confirmationFrame);
        this.retryFrame = null;
        this.confirmationFrame = null;
        this.confirmedRevision = 0;
    }

    /**
     * Reserves space for an overlaid scroll button. Measure even a hidden button because scrolling
     * can reveal it. When the panel is too short, Content disables both buttons and reserves no
     * inset regardless of their CSS height. At either end, clamp the offset to the full CDK extent
     * so the last row clears the indicator.
     *
     * @param direction Top or bottom scroll indicator.
     * @returns Overlap in CSS pixels, or zero if no space is needed.
     */
    private scrollAffordanceInset(direction: 'up' | 'down'): number {
        const panel = this.host.closest('[data-ui-select-overlay]');
        if (panel?.getAttribute('data-ui-select-scroll-controls') === 'hidden') return 0;
        const indicator = panel?.querySelector<HTMLElement>(
            `[data-slot="select-scroll-${direction}-button"]`,
        );
        const view = this.host.ownerDocument.defaultView;
        if (!indicator || !view) return 0;
        const height = view.getComputedStyle(indicator).height;
        const numericHeight = Number.parseFloat(height);
        if (height.endsWith('px') && Number.isFinite(numericHeight))
            return Math.max(0, numericHeight);
        const fontSize = Number.parseFloat(
            view.getComputedStyle(this.host.ownerDocument.documentElement).fontSize,
        );
        const rootFontSize = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 16;
        return height.endsWith('rem') && Number.isFinite(numericHeight)
            ? Math.max(0, numericHeight * rootFontSize)
            : 1.5 * rootFontSize;
    }

    /**
     * Waits a limited number of frames for attachment and layout. CDK can report a range before the
     * rows and spacer mount, so recheck on the next render. A new revision or teardown cancels the
     * previous frame.
     * @param request Current scroll or focus request.
     */
    private retryAfterLayout(request: VirtualScrollRequest): void {
        const view = this.host.ownerDocument.defaultView;
        if (
            !view ||
            this.retryFrame !== null ||
            this.retryAttempts >= 4 ||
            this.destroyRef.destroyed
        )
            return;
        this.retryAttempts += 1;
        this.retryFrame = view.requestAnimationFrame(() => {
            this.retryFrame = null;
            if (this.destroyRef.destroyed || request.revision !== this.requestRevision) return;
            // Retry after layout. The browser may have clamped an early scrollTop to zero before
            // CDK rendered the full spacer.
            this.issuedRevision = 0;
            this.renderRevision.update((revision) => revision + 1);
            this.changeDetector.markForCheck();
        });
    }
}
