import { ViewportScroller } from '@angular/common';
import { Directive, ElementRef, afterEveryRender, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { findComponent } from './catalog';
import { ExamplePageContext } from './example-page-context';

/**
 * An empty outlet between @defer and content projection still counts as loading even after the
 * placeholder has left the DOM.
 */
const PENDING_EXAMPLE = '[data-example-pending], iex-example-outlet:empty';

/**
 * Tracks cards already loading above the initial anchor. The viewport and heading positions
 * distinguish layout shifts from manual scrolling after navigation.
 */
interface PendingAnchor {
    readonly target: HTMLElement;
    readonly slots: Set<Element>;
    readonly top: number;
    scrollY: number;
}

/**
 * Loads a linked example and keeps it in place while neighboring placeholders resolve. Nested
 * anchors without a family name require the entire section because any example may contain the
 * target.
 */
@Directive({ selector: '[iexExampleGrid]', exportAs: 'iexExampleGrid' })
export class ExampleGridDirective {
    private readonly route = inject(ActivatedRoute);
    private readonly fragment = toSignal(this.route.fragment, {
        initialValue: this.route.snapshot.fragment,
    });
    private readonly embedded = inject(ExamplePageContext, { optional: true });
    private readonly requestedExample = computed(() => {
        const fragment = this.fragment();
        const suffix = '-examples';
        if (!fragment?.endsWith(suffix)) return null;

        return findComponent(fragment.slice(0, -suffix.length))?.name ?? null;
    });
    private readonly expandSection = computed(() =>
        Boolean(this.embedded || (this.fragment() && !this.requestedExample())),
    );
    private completed: string | null = null;
    private pendingAnchor: PendingAnchor | null = null;

    /**
     * Reads the DOM only in a browser render cycle with an active fragment. Direct links can
     * leave distant placeholders unloaded indefinitely. The overview waits for all markup.
     * Angular removes the callback with the directive's view.
     */
    constructor() {
        const grid = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
        const scroller = inject(ViewportScroller);
        afterEveryRender(() => {
            const fragment = this.fragment();
            if (this.completed === fragment) {
                if (this.pendingAnchor) {
                    this.settleAnchor(this.pendingAnchor);
                }
                return;
            }
            this.pendingAnchor = null;
            if (!fragment) {
                this.completed = null;
                return;
            }
            if (this.expandSection() && grid.querySelector(PENDING_EXAMPLE)) return;
            const target = grid.ownerDocument.getElementById(fragment);
            if (target && grid.contains(target)) {
                this.completed = fragment;
                // The browser may still be adjusting the old anchor after replacing
                // placeholders. Make the final jump without a competing scroll animation.
                scroller.scrollToAnchor(fragment, { behavior: 'instant' });
                if (!this.expandSection()) {
                    this.trackPrecedingSlots(target);
                }
            }
        });
    }

    /**
     * Allows navigation to create an offscreen card.
     * @param name Component family assigned to this section's slot.
     * @returns Whether to load the module before the card scrolls into view.
     */
    eager(name: string): boolean {
        return this.expandSection() || this.requestedExample() === name;
    }

    /**
     * Tracks pending modules and visible placeholders above the anchor after navigation.
     * Unrelated slots stay unloaded and never delay the jump.
     *
     * @param target Card targeted by the fragment.
     */
    private trackPrecedingSlots(target: HTMLElement): void {
        const view = target.ownerDocument.defaultView;
        const current = target.closest('.example-slot');
        if (!view || !current) return;
        const slots = new Set<Element>();
        let aboveViewport = false;
        for (let slot = current.previousElementSibling; slot; slot = slot.previousElementSibling) {
            const pending = slot.querySelector(PENDING_EXAMPLE);
            if (!pending) continue;
            // Rows appear in order, so stop before later rows. Above the viewport, check
            // existing outlets without measuring their bounds.
            aboveViewport ||= slot.getBoundingClientRect().bottom <= 0;
            if (!aboveViewport || pending.closest('iex-example-outlet')) {
                slots.add(slot);
            }
        }
        if (slots.size) {
            this.pendingAnchor = {
                target,
                slots,
                top: target.getBoundingClientRect().top,
                scrollY: view.scrollY,
            };
        }
    }

    /**
     * Compensates only for layout shifts left after the browser's own scroll anchoring. Stop
     * once the user scrolls and leave focus in place.
     *
     * @param anchor Target position and the small set of neighboring loads to track.
     */
    private settleAnchor(anchor: PendingAnchor): void {
        const count = anchor.slots.size;
        for (const slot of anchor.slots) {
            if (!slot.isConnected || !slot.querySelector(PENDING_EXAMPLE)) {
                anchor.slots.delete(slot);
            }
        }
        if (anchor.slots.size === count) return;
        const view = anchor.target.ownerDocument.defaultView;
        if (!view || !anchor.target.isConnected) {
            this.pendingAnchor = null;
            return;
        }
        const delta = anchor.target.getBoundingClientRect().top - anchor.top;
        // Rounding to a physical pixel can leave a one-CSS-pixel difference even when the
        // browser keeps the anchor in place.
        if (Math.abs(delta) > 1) {
            if (Math.abs(view.scrollY - anchor.scrollY) > 1) {
                this.pendingAnchor = null;
                return;
            }
            view.scrollBy({ top: delta, behavior: 'instant' });
        }
        anchor.scrollY = view.scrollY;
        if (!anchor.slots.size) this.pendingAnchor = null;
    }
}
