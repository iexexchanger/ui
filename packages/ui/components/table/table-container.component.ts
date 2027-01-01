import { preventUiDefault } from '../../utils/activation';
import { isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    PLATFORM_ID,
    afterRenderEffect,
    computed,
    contentChildren,
    inject,
    input,
    signal,
} from '@angular/core';
import { cn } from '../../utils';
import { UiTableDirective } from './table.directive';

/**
 * Optional scroll region for a native table. Enters the tab order only when it overflows and has an
 * accessible name. Keys scroll the container without intercepting nested controls. Measure actual
 * geometry after hydration and skip DOM reads during SSR. Teardown disconnects observers and
 * cancels the pending frame.
 */
@Component({
    selector: 'ui-table-container',
    template: '<ng-content />',
    host: {
        'data-slot': 'table-container',
        '[attr.data-scrollable]': 'overflowing() ? "true" : null',
        '[attr.tabindex]': 'focusable() ? 0 : -1',
        '[attr.role]': 'focusable() ? "region" : null',
        '[attr.aria-label]': 'focusable() ? ariaLabel() : null',
        '[attr.aria-labelledby]': 'focusable() ? ariaLabelledBy() : null',
        '[class]': 'hostClasses()',
        '(focusin)': 'revealFocusedCell($event)',
        '(keydown)': 'onKeydown($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTableContainerComponent {
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly tables = contentChildren<UiTableDirective, ElementRef<HTMLTableElement>>(
        UiTableDirective,
        { descendants: true, read: ElementRef },
    );
    private frame: number | null = null;

    /**
     * Custom classes for the frame. Add a `max-h-*` constraint when needed for `stickyHeader`.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Accessible name of the scroll region. An empty string does not enable tab focus.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });

    /**
     * References an existing label instead of naming the region directly. Callers must supply valid
     * IDs.
     */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });

    /**
     * Measures overflow on either axis in the browser only.
     */
    protected readonly overflowing = signal(false);

    /**
     * Skip unnamed and nonoverflowing regions in the tab order. `tabindex=-1` also suppresses
     * implicit scroll container focus in newer browsers.
     */
    protected readonly focusable = computed<boolean>(
        () =>
            this.overflowing() &&
            Boolean(this.ariaLabel()?.trim() || this.ariaLabelledBy()?.trim()),
    );

    /**
     * Draw the focus ring inside the region to avoid clipping at overflow boundaries.
     */
    protected readonly hostClasses = computed<string>(() =>
        cn(
            'relative block w-full min-w-0 max-w-full overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
            this.className(),
        ),
    );

    /**
     * Observes only the container and projected tables. Batch text and fixed-column changes into
     * one frame without scanning rows or cells.
     */
    constructor() {
        afterRenderEffect((onCleanup) => {
            const tables = this.tables();
            const view = this.element.ownerDocument.defaultView;
            if (!this.browser || !view) {
                return;
            }
            const resize =
                typeof view.ResizeObserver === 'function'
                    ? new view.ResizeObserver(() => this.scheduleMeasure())
                    : null;
            resize?.observe(this.element);
            for (const table of tables) {
                resize?.observe(table.nativeElement);
            }
            const mutations = new view.MutationObserver(() => this.scheduleMeasure());
            mutations.observe(this.element, {
                childList: true,
                characterData: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['class', 'style', 'hidden', 'colspan'],
            });
            this.measureOverflow();
            onCleanup(() => {
                resize?.disconnect();
                mutations.disconnect();
                if (this.frame !== null) {
                    view.cancelAnimationFrame(this.frame);
                    this.frame = null;
                }
            });
        });
    }

    /**
     * Combines multiple `ResizeObserver` and `MutationObserver` notifications into a single
     * measurement.
     */
    private scheduleMeasure(): void {
        const view = this.element.ownerDocument.defaultView;
        if (!view || this.frame !== null) {
            return;
        }
        this.frame = view.requestAnimationFrame(() => {
            this.frame = null;
            this.measureOverflow();
        });
    }

    /**
     * Reads at most four container metrics regardless of row count.
     */
    private measureOverflow(): void {
        this.overflowing.set(
            this.element.scrollWidth > this.element.clientWidth ||
                this.element.scrollHeight > this.element.clientHeight,
        );
    }

    /**
     * Handles sticky cells set by `stickyHeader` and an entire sticky `thead` with filters in Data
     * Table.
     *
     * @param table Table whose focus or scroll position is changing.
     * @returns Height occupied at the top in pixels, or zero for a regular header.
     */
    private stickyHeaderHeight(table: HTMLTableElement): number {
        const header = table.tHead;
        if (!header) {
            return 0;
        }
        if (!table.hasAttribute('data-sticky-header')) {
            const style = table.ownerDocument.defaultView?.getComputedStyle(header);
            if (style?.position !== 'sticky' || style.top === 'auto') {
                return 0;
            }
        }
        return header.offsetHeight;
    }

    /**
     * On Shift+Tab, the browser may consider a control behind the sticky header visible. Scroll the
     * row just below the header without changing page or horizontal scroll position. For tall rows,
     * reveal the field itself.
     *
     * @param event Focus inside a table owned by this container.
     */
    protected revealFocusedCell(event: FocusEvent): void {
        const target = event.target;
        if (!(target instanceof Element) || target.closest('ui-table-container') !== this.element) {
            return;
        }
        const table = target.closest('table');
        const viewport = this.element;
        if (!table || table.tHead?.contains(target) || viewport.scrollTop <= 0) {
            return;
        }
        const headerHeight = this.stickyHeaderHeight(table);
        if (!headerHeight) {
            return;
        }
        const top = viewport.getBoundingClientRect().top + viewport.clientTop + headerHeight;
        const field = target.getBoundingClientRect();
        if (field.top >= top) {
            return;
        }
        const row = target.closest('tr')?.getBoundingClientRect();
        const space = viewport.clientHeight - headerHeight;
        const start = row && row.height <= space ? row.top : field.top;
        viewport.scrollTop -= Math.ceil(top - start);
    }

    /**
     * Provides consistent keyboard scrolling, including on custom hosts in WebKit. Preserve nested
     * control events, modifiers, text selection, and previously canceled actions. Allow a
     * queued jump to reach the measured scroll range without cancelling the original event.
     *
     * @param event Key event targeting the scroll region itself.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (
            event.target !== this.element ||
            !this.focusable() ||
            event.defaultPrevented ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            event.isComposing ||
            this.element.ownerDocument.getSelection()?.isCollapsed === false
        ) {
            return;
        }
        const handled =
            event.key === 'Home' || event.key === 'End'
                ? this.scrollToEdge(event.key === 'End')
                : this.scrollByKey(event.key);
        if (handled) {
            preventUiDefault(event);
        }
    }

    /**
     * Excludes the top header from Page Up and Page Down distances. Ignore nested scroll regions
     * when measuring the parent.
     *
     * @param visible Full scroll region height in pixels.
     * @returns Step in pixels that keeps every row reachable between pages.
     */
    private pageStep(visible: number): number {
        const top = this.element.getBoundingClientRect().top + this.element.clientTop;
        for (const { nativeElement: table } of this.tables()) {
            const bounds = table.getBoundingClientRect();
            // `clientTop` is rounded, but table border coordinates can be fractional.
            if (
                bounds.top <= top + 1 &&
                bounds.bottom > top &&
                table.closest('ui-table-container') === this.element
            ) {
                return Math.max(1, visible - this.stickyHeaderHeight(table));
            }
        }
        return visible;
    }

    /**
     * Scrolls only an overflowing axis by at most the visible data area. Physical left and right
     * arrows retain native `scrollBy` direction in RTL.
     *
     * @param key Arrow, Page Up, or Page Down key. All others pass through.
     * @returns Whether scrolling consumed the key and requires canceling the default action.
     */
    private scrollByKey(key: string): boolean {
        const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
        const vertical =
            key === 'ArrowUp' || key === 'ArrowDown' || key === 'PageUp' || key === 'PageDown';
        if (!horizontal && !vertical) {
            return false;
        }
        const visible = horizontal ? this.element.clientWidth : this.element.clientHeight;
        const extent = horizontal ? this.element.scrollWidth : this.element.scrollHeight;
        if (visible <= 0 || extent <= visible) {
            return false;
        }
        const direction = key === 'ArrowLeft' || key === 'ArrowUp' || key === 'PageUp' ? -1 : 1;
        const step =
            key === 'PageUp' || key === 'PageDown' ? this.pageStep(visible) : Math.min(40, visible);
        this.element.scrollBy(horizontal ? { left: direction * step } : { top: direction * step });
        return true;
    }

    /**
     * Home and End jump to vertical bounds. For horizontal tables they use logical start and end,
     * including negative `scrollLeft` in RTL.
     *
     * @param end Whether to target the end instead of the start.
     * @returns Whether an overflowing axis handled the jump.
     */
    private scrollToEdge(end: boolean): boolean {
        const verticalExtent = this.element.scrollHeight - this.element.clientHeight;
        if (verticalExtent > 0) {
            this.element.scrollTo({ top: end ? verticalExtent : 0 });
            return true;
        }
        const horizontalExtent = this.element.scrollWidth - this.element.clientWidth;
        if (horizontalExtent <= 0) {
            return false;
        }
        const view = this.element.ownerDocument.defaultView;
        const direction = view?.getComputedStyle(this.element).direction === 'rtl' ? -1 : 1;
        this.element.scrollTo({ left: end ? direction * horizontalExtent : 0 });
        return true;
    }
}
