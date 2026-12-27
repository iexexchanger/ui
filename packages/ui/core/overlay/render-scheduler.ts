import { DestroyRef, ErrorHandler, Injectable, inject } from '@angular/core';
import { getConnectedOverlayCssZoom, getConnectedOverlayViewport } from './connected-viewport';
import type { UiConnectedOverlayViewport } from './connected-viewport';

/**
 * Captures the trigger rectangle in viewport CSS pixels and the destination's effective CSS
 * zoom. Both passes of the position strategy must use the same measurements.
 */
export interface UiOverlayGeometry {
    readonly viewport: UiConnectedOverlayViewport;
    readonly rect: DOMRect;
    readonly zoom: number;
}

/**
 * Reads layout before a sibling's placement invalidates it. Opening synchronously needs a fresh
 * viewport because acquiring a scroll lock can change the layout width.
 */
export function measureOverlay(
    anchor: HTMLElement,
    pane: HTMLElement,
    viewport: UiConnectedOverlayViewport = getConnectedOverlayViewport(anchor.ownerDocument),
): UiOverlayGeometry {
    return {
        viewport,
        rect: anchor.getBoundingClientRect(),
        zoom: getConnectedOverlayCssZoom(pane),
    };
}

/**
 * Identifies a single activation. Reopening the same pane creates a new registration so a
 * cancelled placement cannot run on the replacement.
 */
interface Placement {
    readonly pane: HTMLElement;
    readonly anchor: () => HTMLElement | null;
    readonly place: (geometry: UiOverlayGeometry) => void;
}

/**
 * Coalesces local resize notifications and disconnects the owner on close.
 */
export interface UiRenderWatch {
    readonly schedule: () => void;
    readonly disconnect: () => void;
}

/**
 * Groups overlay updates per application and per window. Server renders never create a queue.
 * An iframe can use a different visual viewport or animation clock from its parent.
 */
@Injectable({ providedIn: 'root' })
export class UiRenderScheduler {
    private readonly errors = inject(ErrorHandler);
    private readonly queues = new Map<Window, WindowQueue>();

    /**
     * Release every listener and frame if the injector is destroyed before the last panel.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => {
            for (const queue of this.queues.values()) queue.destroy();
            this.queues.clear();
        });
    }

    /**
     * Registers an active pane until its exit begins. Resolve the anchor on demand because
     * owners can retarget a mounted portal without replacing its DOM.
     */
    watch(view: Window, placement: Placement): UiRenderWatch {
        let queue = this.queues.get(view);
        if (!queue) {
            queue = new WindowQueue(view, this.errors, () => this.queues.delete(view));
            this.queues.set(view, queue);
        }
        return queue.watch(placement);
    }
}

/**
 * Keeps a single set of passive listeners for this window until the last active pane closes.
 */
class WindowQueue {
    private readonly visual: VisualViewport | null;
    private readonly active = new Set<Placement>();
    private readonly pending = new Set<Placement>();
    private frame: number | null = null;

    /**
     * Listen in capture phase because scrolling a nested element does not bubble.
     */
    constructor(
        private readonly view: Window,
        private readonly errors: ErrorHandler,
        private readonly release: () => void,
    ) {
        this.visual = view.visualViewport;
        view.document.addEventListener('scroll', this.onScroll, { capture: true, passive: true });
        view.addEventListener('resize', this.onViewportChange, { passive: true });
        this.visual?.addEventListener('resize', this.onViewportChange, { passive: true });
        this.visual?.addEventListener('scroll', this.onViewportChange, { passive: true });
    }

    /**
     * Remove only this activation's pending work. A queued frame may still serve other panes.
     */
    watch(placement: Placement): UiRenderWatch {
        this.active.add(placement);
        return {
            /**
             * Refresh this pane and any controls anchored inside it after a local resize.
             */
            schedule: (): void => this.schedule(placement),
            /**
             * Ignore duplicate closes and stop listening after the final pane leaves.
             */
            disconnect: (): void => {
                if (!this.active.delete(placement)) return;
                this.pending.delete(placement);
                if (!this.pending.size) this.cancelFrame();
                if (!this.active.size) {
                    this.destroy();
                    this.release();
                }
            },
        };
    }

    /**
     * Drop queued DOM references even if the browser has suspended the animation clock.
     */
    destroy(): void {
        this.cancelFrame();
        this.pending.clear();
        this.active.clear();
        this.view.document.removeEventListener('scroll', this.onScroll, true);
        this.view.removeEventListener('resize', this.onViewportChange);
        this.visual?.removeEventListener('resize', this.onViewportChange);
        this.visual?.removeEventListener('scroll', this.onViewportChange);
    }

    /**
     * Ignore a pane's own scrolling and unrelated containers. Use the window's native Node
     * constructor so targets in an iframe pass the check.
     */
    private readonly onScroll = (event: Event): void => {
        const NodeType = this.view.document.defaultView?.Node;
        const target = event.target;
        if (!NodeType || !(target instanceof NodeType)) return;
        for (const placement of this.active) {
            if (!this.pending.has(placement) && target.contains(this.readAnchor(placement))) {
                this.schedule(placement);
            }
        }
    };

    /**
     * A viewport change can affect every active pane regardless of the scroll container.
     */
    private readonly onViewportChange = (): void => {
        for (const placement of this.active) this.schedule(placement);
    };

    /**
     * Multiple event sources and resize observers can report the same pane in one frame.
     */
    private schedule(placement: Placement): void {
        if (!this.active.has(placement)) return;
        this.pending.add(placement);
        this.frame ??= this.view.requestAnimationFrame(() => this.flush());
    }

    /**
     * Clear the handle before the next panel opens, including when the browser returned zero.
     */
    private cancelFrame(): void {
        if (this.frame !== null) this.view.cancelAnimationFrame(this.frame);
        this.frame = null;
    }

    /**
     * Keep one closing or faulty owner from blocking independent panes in the same frame.
     */
    private readAnchor(placement: Placement): HTMLElement | null {
        if (!this.active.has(placement)) return null;
        try {
            return placement.anchor();
        } catch (error) {
            this.errors.handleError(error);
            return null;
        }
    }

    /**
     * A scroll or resize can move an entire pane without resizing its nested triggers.
     * Link each unqueued trigger to its closest active pane. Map iteration visits newly
     * queued descendants as well, even when a child registered before its parent.
     */
    private includeDescendants(queued: Map<HTMLElement, Placement>): void {
        if (queued.size === this.active.size) return;
        const panes = new Set<HTMLElement>();
        for (const placement of this.active) panes.add(placement.pane);
        const children = new Map<HTMLElement, Placement[]>();
        for (const placement of this.active) {
            if (queued.has(placement.pane)) continue;
            const parent = parentPane(this.readAnchor(placement), panes);
            if (!parent) continue;
            const siblings = children.get(parent);
            if (siblings) siblings.push(placement);
            else children.set(parent, [placement]);
        }
        for (const pane of queued.keys()) {
            const nested = children.get(pane);
            if (!nested) continue;
            for (const child of nested) queued.set(child.pane, child);
        }
    }

    /**
     * Measure siblings as a group, then place them. A nested anchor moves with its parent, so
     * defer its read until the parent's final collision correction. New requests made during
     * placement belong to the next frame even on clocks with rounded timestamps.
     */
    private flush(): void {
        this.frame = null;
        const remaining = new Map<HTMLElement, Placement>();
        for (const placement of this.pending) remaining.set(placement.pane, placement);
        this.pending.clear();
        this.includeDescendants(remaining);
        const viewport = getConnectedOverlayViewport(this.view.document);
        while (remaining.size) {
            const batch = new Map<Placement, UiOverlayGeometry>();
            for (const placement of remaining.values()) {
                const anchor = this.readAnchor(placement);
                if (!anchor) {
                    remaining.delete(placement.pane);
                    continue;
                }
                if (parentPane(anchor, remaining)) continue;
                try {
                    batch.set(placement, measureOverlay(anchor, placement.pane, viewport));
                } catch (error) {
                    remaining.delete(placement.pane);
                    this.errors.handleError(error);
                }
            }
            // Invalid cyclic anchors cannot be placed in dependency order.
            if (!batch.size) return;
            for (const [placement, geometry] of batch) {
                remaining.delete(placement.pane);
                if (!this.active.has(placement)) continue;
                try {
                    placement.place(geometry);
                } catch (error) {
                    this.errors.handleError(error);
                }
            }
        }
    }
}

/**
 * Find the nearest pane in the supplied set without measuring layout. A trigger can
 * move between portals after registration, so ancestry is resolved in the current frame.
 */
function parentPane(
    anchor: HTMLElement | null,
    panes: ReadonlySet<HTMLElement> | ReadonlyMap<HTMLElement, Placement>,
): HTMLElement | null {
    for (let node = anchor; node; node = node.parentElement) {
        if (panes.has(node)) return node;
    }
    return null;
}
