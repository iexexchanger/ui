import { DestroyRef, inject } from '@angular/core';
import { snapshotItemsInDomOrder } from './snapshot-items-in-dom-order';

/**
 * Caches projected row order between keystrokes. Replacing the available items, reordering the
 * DOM, or changing owners invalidates the snapshot. Skip caching for manual registrations outside
 * the list.
 * @typeParam T An entry with its own DOM element.
 */
export class UiProjectedListOrder<T extends { readonly element: HTMLElement }> {
    private observer: MutationObserver | null = null;
    private root: HTMLElement | null = null;
    private source: readonly T[] | null = null;
    private ordered: readonly T[] | null = null;

    /**
     * Disconnect when the owner is destroyed, even if the panel is open.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => this.reset());
    }

    /**
     * Detects reordering synchronously before MutationObserver delivers its records. Without an
     * observer, always read the current DOM.
     * @param items Reactive snapshot of filtered, enabled rows.
     * @param root List container, or null for manual registrations.
     * @returns Available rows in keyboard order.
     */
    read(items: readonly T[], root: HTMLElement | null): readonly T[] {
        if (this.root !== root) {
            this.reset();
            const Observer = root?.ownerDocument.defaultView?.MutationObserver;
            if (root && Observer) {
                this.root = root;
                this.observer = new Observer(() => this.invalidate());
                this.observer.observe(root, { childList: true, subtree: true });
            }
        }
        if (this.observer?.takeRecords().length) {
            this.invalidate();
        }
        if (this.observer && this.source === items && this.ordered) {
            return this.ordered;
        }
        const ordered = snapshotItemsInDomOrder(items, root, (item) => item.element);
        if (ordered) {
            if (this.observer) {
                this.source = items;
                this.ordered = ordered;
            }
            return ordered;
        }
        this.invalidate();
        return [...items].sort((first, second) => {
            const relation = first.element.compareDocumentPosition(second.element);
            if (relation & 1) return 0;
            if (relation & 4) return -1;
            if (relation & 2) return 1;
            return 0;
        });
    }

    /**
     * Releases the panel when it closes or a different list replaces it.
     */
    reset(): void {
        this.observer?.disconnect();
        this.observer = null;
        this.root = null;
        this.invalidate();
    }

    /**
     * Releases previous entries while continuing to observe the list.
     */
    private invalidate(): void {
        this.source = null;
        this.ordered = null;
    }
}
