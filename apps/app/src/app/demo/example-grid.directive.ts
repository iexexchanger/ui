import { ViewportScroller } from '@angular/common';
import {
    DestroyRef,
    Directive,
    ElementRef,
    afterEveryRender,
    computed,
    inject,
} from '@angular/core';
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
 * Tracks cards already loading above the initial anchor. The intended viewport offset
 * stays fixed until the cards settle or the user takes control of navigation.
 */
interface PendingAnchor {
    readonly target: HTMLElement;
    readonly slots: Set<Element>;
    readonly top: number;
    readonly interactions: AbortController;
    fontFrame: number | undefined;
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
        inject(DestroyRef).onDestroy(() => this.releaseAnchor());
        afterEveryRender(() => {
            const fragment = this.fragment();
            if (this.completed === fragment) {
                if (this.pendingAnchor) {
                    this.settleAnchor(this.pendingAnchor);
                }
                return;
            }
            this.releaseAnchor();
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
        const fonts = target.ownerDocument.fonts;
        if (slots.size || fonts?.status === 'loading') {
            // Native scroll anchoring can change scrollY by only part of the layout shift.
            // Listen for user input instead of interpreting that change as a manual scroll.
            const interactions = new AbortController();
            const anchor: PendingAnchor = {
                target,
                slots,
                top: target.getBoundingClientRect().top,
                interactions,
                fontFrame: undefined,
            };
            this.pendingAnchor = anchor;
            for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
                view.addEventListener(event, () => this.releaseAnchor(), {
                    capture: true,
                    passive: true,
                    signal: interactions.signal,
                });
            }
            if (!slots.size) this.correctPosition(anchor);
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
        if (anchor.slots.size !== count) this.correctPosition(anchor);
    }

    /**
     * Compare against the original header offset after either an example or the web font
     * finishes loading. The browser may already have compensated for some or all of the shift.
     */
    private correctPosition(anchor: PendingAnchor): void {
        const view = anchor.target.ownerDocument.defaultView;
        if (!view || !anchor.target.isConnected) {
            this.releaseAnchor();
            return;
        }
        const delta = anchor.target.getBoundingClientRect().top - anchor.top;
        // Rounding to a physical pixel can leave a one-CSS-pixel difference even when the
        // browser keeps the anchor in place.
        if (Math.abs(delta) > 1) {
            view.scrollBy({ top: delta, behavior: 'instant' });
        }
        if (anchor.slots.size) return;
        const fonts = anchor.target.ownerDocument.fonts;
        if (fonts?.status !== 'loading') {
            this.releaseAnchor();
            return;
        }
        // WebKit can finish a pending layout without dispatching loadingdone. Wait for
        // the font set and let the browser apply its own scroll adjustment first.
        void fonts.ready.then(() => {
            if (this.pendingAnchor !== anchor) return;
            anchor.fontFrame = view.requestAnimationFrame(() => {
                anchor.fontFrame = undefined;
                this.correctPosition(anchor);
            });
        });
    }

    /**
     * Stop listening as soon as the user interacts, the fragment changes, all preceding
     * cards finish loading, or the grid leaves the view.
     */
    private releaseAnchor(): void {
        const anchor = this.pendingAnchor;
        if (!anchor) return;
        anchor.interactions.abort();
        if (anchor.fontFrame !== undefined) {
            anchor.target.ownerDocument.defaultView?.cancelAnimationFrame(anchor.fontFrame);
        }
        this.pendingAnchor = null;
    }
}
