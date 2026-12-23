import {
    DestroyRef,
    Directive,
    ElementRef,
    afterNextRender,
    afterRenderEffect,
    inject,
    input,
} from '@angular/core';

/**
 * Isolates mixed-direction identifiers from neighboring punctuation. The element retains the
 * original text for screen readers, copying and form submission.
 */
@Directive({
    selector: '[uiBidiText]',
    host: {
        '[attr.dir]': 'direction() || "auto"',
        '[style.unicode-bidi]': '"isolate"',
    },
})
export class UiBidiTextDirective {
    /**
     * Use auto for natural text or set a fixed direction for identifiers and signed values.
     * A bare attribute uses automatic direction detection.
     */
    readonly direction = input<'auto' | 'ltr' | 'rtl' | ''>('auto', { alias: 'uiBidiText' });
}

/**
 * Returns the smallest scroll offset that exposes a control inside the unoccluded interval.
 * If the control is larger than the available interval, keep its leading edge visible.
 *
 * @param start First edge of the focus target in viewport CSS pixels.
 * @param end Last edge of the target in the same coordinates.
 * @param low First available coordinate inside the scrolling region.
 * @param high Last available coordinate after subtracting pinned controls.
 */
function revealOffset(start: number, end: number, low: number, high: number): number {
    if (high <= low) return 0;
    if (start < low || end - start > high - low) return start - low;
    return Math.max(0, end - high);
}

/**
 * Keeps focus outside the space reserved for sticky controls. Attach to the element that owns
 * scrolling. The directive never changes focus or scrolls another region. Direction-independent
 * physical insets also support sticky columns on the right of an RTL table.
 */
@Directive({ selector: '[uiFocusRegion]' })
export class UiFocusRegionDirective {
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Sticky edge sizes in CSS pixels. Unspecified edges reserve no space. Changing the insets
     * after a sticky control expands also reveals the current focus without moving it.
     */
    readonly focusInsets = input<Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>>({});

    /**
     * Waits for the browser's native focus scroll before accounting for sticky edges. A mobile
     * keyboard can resize or pan the viewport after focus has already settled. Inset updates
     * share the same frame queue without disconnecting and recreating observers.
     */
    constructor() {
        let requestReveal: (() => void) | undefined;
        afterRenderEffect({
            read: () => {
                this.focusInsets();
                requestReveal?.();
            },
        });
        afterNextRender(() => {
            const view = this.host.ownerDocument.defaultView;
            if (!view) return;
            let frame: number | null = null;
            /**
             * Batches viewport and focus events. A later focus change supersedes an earlier one.
             */
            const queue = (): void => {
                if (frame !== null || !this.host.contains(this.host.ownerDocument.activeElement))
                    return;
                frame = view.requestAnimationFrame(() => {
                    frame = null;
                    this.revealFocus(view.visualViewport);
                });
            };
            requestReveal = queue;
            this.host.addEventListener('focusin', queue);
            const viewport = view.visualViewport;
            viewport?.addEventListener('resize', queue);
            viewport?.addEventListener('scroll', queue);
            const observer = view.ResizeObserver ? new view.ResizeObserver(queue) : null;
            observer?.observe(this.host);
            queue();
            this.destroyRef.onDestroy(() => {
                this.host.removeEventListener('focusin', queue);
                viewport?.removeEventListener('resize', queue);
                viewport?.removeEventListener('scroll', queue);
                observer?.disconnect();
                if (frame !== null) view.cancelAnimationFrame(frame);
            });
        });
    }

    /**
     * Intersects the scroll port with the visible viewport, then applies at most one write per
     * axis. Conversion through the host scale keeps offsets in local CSS pixels.
     */
    private revealFocus(viewport: VisualViewport | null): void {
        const host = this.host;
        const active = host.ownerDocument.activeElement;
        if (!active || active === host || !host.contains(active)) return;
        const target = active.getBoundingClientRect();
        const bounds = host.getBoundingClientRect();
        const x = host.offsetWidth ? bounds.width / host.offsetWidth : 1;
        const y = host.offsetHeight ? bounds.height / host.offsetHeight : 1;
        if (x <= 0 || y <= 0) return;
        const left = bounds.left + host.clientLeft * x;
        const top = bounds.top + host.clientTop * y;
        const insets = this.focusInsets();
        const dx = revealOffset(
            target.left,
            target.right,
            Math.max(left + (insets.left ?? 0) * x, viewport?.offsetLeft ?? -Infinity),
            Math.min(
                left + (host.clientWidth - (insets.right ?? 0)) * x,
                viewport ? viewport.offsetLeft + viewport.width : Infinity,
            ),
        );
        const dy = revealOffset(
            target.top,
            target.bottom,
            Math.max(top + (insets.top ?? 0) * y, viewport?.offsetTop ?? -Infinity),
            Math.min(
                top + (host.clientHeight - (insets.bottom ?? 0)) * y,
                viewport ? viewport.offsetTop + viewport.height : Infinity,
            ),
        );
        const nextX = host.scrollLeft + dx / x;
        const nextY = host.scrollTop + dy / y;
        if (dx) host.scrollLeft = nextX;
        if (dy) host.scrollTop = nextY;
    }
}
