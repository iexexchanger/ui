import { isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    PLATFORM_ID,
    computed,
    inject,
    input,
    numberAttribute,
    viewChild,
} from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';

import { cn } from '../../utils';
import { UiScrollAreaComponent } from './scroll-area.component';

/**
 * Native scroll area with visually hidden system scrollbars.
 *
 * The component host receives focus and an accessible name. The browser handles keyboard input,
 * wheel events, and touch momentum. One observer watches the viewport and content sizes,
 * batching measurements in the root's animation frame.
 */
@Component({
    selector: 'ui-scroll-area-viewport',
    template: `
        <div #content class="ui-scroll-area-content" data-slot="scroll-area-content">
            <ng-content />
        </div>
    `,
    styles: [`
        :host {
            display: block;
            width: 100%;
            height: 100%;
            min-width: 0;
            min-height: 0;
            overflow: auto;
            border-radius: inherit;
            scrollbar-width: none;
        }

        :host::-webkit-scrollbar {
            display: none;
        }

        .ui-scroll-area-content {
            display: flow-root;
            width: fit-content;
            min-width: 100%;
            min-height: 100%;
        }
    `],
    host: {
        'data-slot': 'scroll-area-viewport',
        '[class]': 'hostClass()',
        '[attr.tabindex]': 'tabIndex()',
        '[attr.role]': 'ariaLabel() || ariaLabelledBy() ? "region" : null',
        '[attr.aria-label]': 'ariaLabel()',
        '[attr.aria-labelledby]': 'ariaLabelledBy()',
        '[style.overscroll-behavior]': 'overscrollBehavior()',
        '[style.--scroll-area-overflow-y-start.px]': 'root.metrics().scrollTop',
        '[style.--scroll-area-overflow-y-end.px]': 'remainingVertical()',
        '[style.--scroll-area-overflow-x-start.px]': 'root.metrics().scrollLeft',
        '[style.--scroll-area-overflow-x-end.px]': 'remainingHorizontal()',
    },
    exportAs: 'uiScrollAreaViewport',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiScrollAreaViewportComponent implements AfterViewInit, OnDestroy {
    protected readonly root = inject(UiScrollAreaComponent);
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;
    private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly contentRef = viewChild.required<ElementRef<HTMLElement>>('content');
    private resizeObserver: ResizeObserver | null = null;
    private removeScrollListener: (() => void) | null = null;

    readonly className = input<string>('', { alias: 'class' });
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });

    /**
     * Adds the viewport to the tab order without extra buttons. Set `tabindex=-1` explicitly
     * for a viewport inside a composite widget.
     */
    readonly tabIndex = input(0, { alias: 'tabindex', transform: numberAttribute });

    /**
     * Controls scrolling at the viewport boundary. By default, momentum stays inside the
     * viewport. Set `auto` to allow scrolling to continue on the parent page.
     */
    readonly overscrollBehavior = input<'auto' | 'contain' | 'none'>('contain');

    protected readonly hostClass = computed(() => cn(
        'ui-scroll-area-viewport block size-full min-h-0 min-w-0 rounded-[inherit] outline-none transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none',
        this.className(),
    ));

    protected readonly remainingVertical = computed(() => {
        const metrics = this.root.metrics();
        return Math.max(0, metrics.scrollHeight - metrics.clientHeight - metrics.scrollTop);
    });

    protected readonly remainingHorizontal = computed(() => {
        const metrics = this.root.metrics();
        return Math.max(0, metrics.scrollWidth - metrics.clientWidth - metrics.scrollLeft);
    });

    /**
     * Registers the mounted element and observes size changes only. The passive scroll listener
     * preserves native scrolling and touch momentum.
     */
    ngAfterViewInit(): void {
        this.root.registerViewport(this);
        if (!this.isBrowser) {
            return;
        }

        const onScroll = (): void => {
            this.root.handleViewportScroll();
        };
        this.hostElement.addEventListener('scroll', onScroll, { passive: true });
        this.removeScrollListener = () => this.hostElement.removeEventListener('scroll', onScroll);

        const view = this.hostElement.ownerDocument.defaultView;
        if (view?.ResizeObserver) {
            const observer: ResizeObserver = new view.ResizeObserver(() => this.root.requestMeasure());
            observer.observe(this.hostElement);
            observer.observe(this.contentRef().nativeElement);
            this.resizeObserver = observer;
        }
    }

    /**
     * Removes listeners and disconnects the observer regardless of scroll position. The root
     * cancels pending measurements and releases its reference to the element.
     */
    ngOnDestroy(): void {
        this.removeScrollListener?.();
        this.removeScrollListener = null;
        this.resizeObserver?.disconnect();
        this.resizeObserver = null;
        this.root.unregisterViewport(this);
    }

    /**
     * Returns the scrollable element directly for external control. Use it with `scrollTo`,
     * `focus`, or the CDK without an extra wrapper.
     */
    getViewportElement(): HTMLElement {
        return this.hostElement;
    }

    /**
     * Focuses the viewport with standard `HTMLElement.focus` options. Pass `preventScroll` to
     * preserve the page position during programmatic focus.
     */
    focus(options?: FocusOptions): void {
        this.hostElement.focus(options);
    }
}
