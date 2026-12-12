import { nonNegativePixels } from './message-scroller.geometry';
import type { MessageRowGeometry, MessageViewportGeometry } from './message-scroller.geometry';

/**
 * Row metadata is independent of height and visibility. Editing text requires neither registration
 * nor a full tree scan.
 */
export interface MessageRegistration {
    readonly messageId: string | null;
    readonly scrollAnchor: boolean;
}

/**
 * Consistent viewport, row, and anchor coordinates for one frame. Scroll logic uses this snapshot
 * without measuring individual nodes.
 */
export interface MessageLayout extends MessageViewportGeometry {
    readonly rows: readonly MessageRowGeometry[];
    readonly anchors: readonly MessageRowGeometry[];
}

/**
 * Returns an empty layout with no references to detached elements. Retains viewport height while
 * content attachment is pending.
 */
function emptyLayout(height = 0): MessageLayout {
    return {
        rows: [],
        anchors: [],
        height,
        paddingStart: 0,
        paddingEnd: 0,
        contentBottom: 0,
        gap: 0,
    };
}

/**
 * Caches measurements for one conversation independently of reading mode and timers. Text edits
 * require measuring only the affected suffix. Reordering rebuilds the DOM order index. Width
 * changes invalidate every size.
 */
export class MessageMeasurements {
    private snapshot = emptyLayout();
    private orderDirty = true;
    private orderedElements: HTMLElement[] = [];
    /**
     * Keep measurements for the unchanged prefix in content coordinates. The index locates the
     * first changed row without a DOM search.
     */
    private readonly orderedIndices = new Map<HTMLElement, number>();
    private readonly cachedRows = new Map<Element, MessageRowGeometry | null>();
    private readonly dirtyRows = new Set<HTMLElement>();
    private directChildren: readonly Element[] = [];
    private readonly childBottoms = new Map<Element, number>();
    private fullGeometryDirty = true;
    private contentTop = 0;
    private contentWidth = 0;
    private childBoundsDirty = true;

    /**
     * Reads the controller's registrations without modifying them. `registerItem` always supplies
     * HTML elements as map keys.
     */
    constructor(private readonly registrations: ReadonlyMap<Node, MessageRegistration>) {}

    /**
     * Returns the latest consistent snapshot for commands and native scroll events.
     */
    get current(): MessageLayout {
        return this.snapshot;
    }

    /**
     * Invalidates all coordinates and, when membership changes, row order. Coalesces notifications
     * until the next measurement.
     */
    invalidate(orderChanged = false): void {
        this.orderDirty ||= orderChanged;
        this.fullGeometryDirty = true;
    }

    /**
     * Drops the unregistered row from the measurement queue and clears its cache entry.
     */
    forget(element: HTMLElement): void {
        this.cachedRows.delete(element);
        this.dirtyRows.delete(element);
        this.invalidate(true);
    }

    /**
     * Check registration identity to support elements from other windows without relying on a
     * global HTMLElement constructor.
     */
    private isRegistered(node: Node): node is HTMLElement {
        return this.registrations.has(node);
    }

    /**
     * Marks changed messages without reading the unchanged prefix. Missing targets or a viewport
     * change require a full refresh. Content changes recheck its wrappers. Measurement also
     * verifies width, padding, and prefix boundaries.
     *
     * @param entries Observed CSS box changes delivered by the browser.
     */
    resize(entries: readonly ResizeObserverEntry[], content: HTMLElement | null): void {
        if (entries.length === 0) {
            this.invalidate();
            return;
        }
        let contentResized = false;
        for (const entry of entries) {
            if (this.isRegistered(entry.target)) {
                this.dirtyRows.add(entry.target);
            } else if (entry.target === content) {
                contentResized = true;
            } else {
                this.fullGeometryDirty = true;
            }
        }
        if (contentResized) {
            this.childBoundsDirty ||= this.dirtyRows.size === 0;
        }
    }

    /**
     * Associates rich text mutations with the nearest registered row. Structural changes, unknown
     * outer markup, and Content settings require full measurement. Spacer writes never schedule
     * another frame.
     *
     * @param records One batch of content changes from MutationObserver.
     */
    mutate(records: readonly MutationRecord[], content: HTMLElement): void {
        if (this.changesItemOrder(records)) this.invalidate(true);
        for (const record of records) {
            let current =
                record.target.nodeType === 1 ? record.target : record.target.parentElement;
            while (
                current &&
                current !== content &&
                !this.isRegistered(current)
            ) {
                current = current.parentElement;
            }
            if (current && this.isRegistered(current)) {
                this.dirtyRows.add(current);
            } else {
                this.fullGeometryDirty = true;
            }
        }
    }

    /**
     * Distinguishes row reordering from edits inside an existing message. Inspects only added and
     * removed subtrees so a small Markdown fragment never requires scanning every registered row.
     *
     * @param records Browser mutations inside Content.
     * @returns Whether the structural change includes a registered row.
     */
    private changesItemOrder(records: readonly MutationRecord[]): boolean {
        for (const record of records) {
            if (record.type !== 'childList') {
                continue;
            }
            for (const node of [...record.addedNodes, ...record.removedNodes]) {
                if (!this.registeredItemsIn(node).next().done) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * Lists registered rows in DOM order within one subtree. TreeWalker visits elements linearly,
     * including rows in custom wrappers, without pairwise position comparisons.
     *
     * @param root Changed subtree root or Content for a complete order snapshot.
     * @returns Registered elements inside the supplied root.
     */
    private *registeredItemsIn(root: Node): Generator<HTMLElement, void> {
        const documentRef = root.ownerDocument;
        if (!documentRef) {
            return;
        }
        const walker = documentRef.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
        let current: Node | null = root;
        while (current) {
            if (this.isRegistered(current)) {
                yield current;
            }
            current = walker.nextNode();
        }
    }

    /**
     * Measures the changed suffix before writing `scrollTop` or spacer height. Growth of the last
     * message takes a constant number of DOM reads by reusing earlier measurements and checking two
     * boundary rows.
     *
     * Changes to width, padding, order, or boundaries invalidate the cache. Excludes rows without a
     * CSS box but keeps empty boxes as targets.
     *
     * @param viewport Scroll container or null after disconnection.
     * @param content Container of registered messages.
     * @param spacer Trailing space excluded from the actual end of history.
     * @param force Request a full snapshot for a synchronous command before observers run.
     */
    measure(
        viewport: HTMLElement | null,
        content: HTMLElement | null,
        spacer: HTMLElement | null,
        force: boolean,
    ): void {
        if (!viewport || !content) {
            this.clear(viewport?.clientHeight);
            return;
        }
        let full = force || this.fullGeometryDirty || this.orderDirty;
        if (this.orderDirty) {
            this.orderedElements = Array.from(this.registeredItemsIn(content));
            this.orderedIndices.clear();
            this.orderedElements.forEach((element, index) =>
                this.orderedIndices.set(element, index),
            );
            this.orderDirty = false;
        }
        const viewportTop = viewport.getBoundingClientRect().top + viewport.clientTop;
        const scrollTop = viewport.scrollTop;
        const contentRect = content.getBoundingClientRect();
        const contentTop = contentRect.top - viewportTop + scrollTop;
        const style = viewport.ownerDocument.defaultView?.getComputedStyle(content);
        const paddingStart = nonNegativePixels(Number.parseFloat(style?.paddingTop ?? '0'));
        const paddingEnd = nonNegativePixels(Number.parseFloat(style?.paddingBottom ?? '0'));
        const gap = nonNegativePixels(Number.parseFloat(style?.rowGap ?? '0'));
        full ||=
            Math.abs(contentTop - this.contentTop) > 0.5 ||
            Math.abs(contentRect.width - this.contentWidth) > 0.5 ||
            paddingStart !== this.snapshot.paddingStart ||
            paddingEnd !== this.snapshot.paddingEnd ||
            gap !== this.snapshot.gap;
        let firstDirty = full ? 0 : this.orderedElements.length;
        if (!full) {
            for (const element of this.dirtyRows) {
                firstDirty = Math.min(firstDirty, this.orderedIndices.get(element) ?? 0);
            }
            // Custom wrapper alignment can shift earlier messages together with the last rows.
            // Remeasure the entire history in that case.
            if (!this.isCachedPrefixStable(firstDirty, viewportTop, scrollTop)) {
                full = true;
                firstDirty = 0;
            }
        }
        if (full) {
            this.cachedRows.clear();
            this.childBottoms.clear();
            this.directChildren = Array.from(content.children).filter(
                (child) => child !== spacer,
            );
        }
        const rows: MessageRowGeometry[] = [];
        const anchors: MessageRowGeometry[] = [];
        let contentBottom = contentTop + paddingStart;
        for (let index = 0; index < this.orderedElements.length; index += 1) {
            const element = this.orderedElements[index];
            if (!element) continue;
            const row =
                index < firstDirty
                    ? this.cachedRows.get(element)
                    : this.measureRow(element, viewportTop, scrollTop);
            if (index >= firstDirty) this.cachedRows.set(element, row ?? null);
            if (!row) continue;
            rows.push(row);
            if (row.scrollAnchor) anchors.push(row);

            contentBottom = Math.max(contentBottom, row.bottom);
        }
        let dirtyChild: Element | undefined = this.orderedElements[firstDirty];
        while (dirtyChild?.parentElement && dirtyChild.parentElement !== content) {
            dirtyChild = dirtyChild.parentElement;
        }
        let refreshChildren = full || this.childBoundsDirty;
        for (const child of this.directChildren) {
            refreshChildren ||= child === dirtyChild;
            let bottom = this.cachedRows.get(child)?.bottom;
            if (bottom === undefined) {
                bottom = refreshChildren ? undefined : this.childBottoms.get(child);
                bottom ??= child.getBoundingClientRect().bottom - viewportTop + scrollTop;
            }
            this.childBottoms.set(child, bottom);
            contentBottom = Math.max(contentBottom, bottom);
        }
        this.snapshot = {
            rows,
            anchors,
            height: viewport.clientHeight,
            paddingStart,
            paddingEnd,
            contentBottom: contentBottom + paddingEnd,
            gap,
        };
        this.contentTop = contentTop;
        this.contentWidth = contentRect.width;
        this.fullGeometryDirty = false;
        this.childBoundsDirty = false;
        this.dirtyRows.clear();
    }

    /**
     * Verifies both ends of the cached prefix before reuse. This supports wrappers and custom
     * alignment without checking every earlier message on routine streaming updates.
     *
     * @param end Exclusive upper bound of the prefix in current DOM order.
     * @param viewportTop Top of the viewport's inner area in screen CSS coordinates.
     * @param scrollTop Current native scroll offset in pixels.
     * @returns Whether the measured bounds of both reference rows still match.
     */
    private isCachedPrefixStable(end: number, viewportTop: number, scrollTop: number): boolean {
        const first = this.snapshot.rows[0];
        let last: MessageRowGeometry | null | undefined;
        for (let index = end - 1; index >= 0; index -= 1) {
            const element = this.orderedElements[index];
            last = element ? this.cachedRows.get(element) : undefined;
            if (last) break;
        }
        for (const cached of new Set([first, last])) {
            if (!cached || (this.orderedIndices.get(cached.element) ?? end) >= end) continue;
            const current = this.measureRow(cached.element, viewportTop, scrollTop);
            if (
                !current ||
                Math.abs(current.top - cached.top) > 0.5 ||
                Math.abs(current.bottom - cached.bottom) > 0.5
            ) {
                return false;
            }
        }
        return true;
    }

    /**
     * Measures a registered row, preserving zero-height boxes. Rows without a CSS box are excluded
     * from ordered geometry and binary search.
     *
     * @param element Registered message element.
     * @param viewportTop Top of the viewport's inner area in screen CSS coordinates.
     * @param scrollTop Native offset for converting screen positions to content coordinates.
     * @returns Message geometry or null for a hidden or unregistered row.
     */
    private measureRow(
        element: HTMLElement,
        viewportTop: number,
        scrollTop: number,
    ): MessageRowGeometry | null {
        const registration = this.registrations.get(element);
        if (!registration) return null;
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0 && element.getClientRects().length === 0)
            return null;
        return {
            element,
            ...registration,
            top: rect.top - viewportTop + scrollTop,
            bottom: rect.bottom - viewportTop + scrollTop,
        };
    }

    /**
     * Releases the cache with the viewport so detached rows and wrappers can be collected. Each new
     * connection starts with a full snapshot regardless of previous invalidation state.
     */
    clear(height = 0): void {
        this.snapshot = emptyLayout(height);
        this.orderedElements = [];
        this.orderDirty = true;
        this.cachedRows.clear();
        this.orderedIndices.clear();
        this.dirtyRows.clear();
        this.childBottoms.clear();
        this.directChildren = [];
        this.fullGeometryDirty = true;
        this.childBoundsDirty = true;
    }
}
