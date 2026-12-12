import { signal } from '@angular/core';
import type { UiDropdownMenuContext, UiDropdownMenuOpenFocusMode, UiDropdownMenuRegisteredItem } from './dropdown-menu.tokens';
import { isPointerInTransit } from '../../core/overlay/pointer-transit';
import { UiItemRegistry } from '../../utils/item-registry';
import { snapshotItemsInDomOrder } from '../../utils/snapshot-items-in-dom-order';

/**
 * Shared navigation for root menus and submenus.
 *
 * Items stay in their own context regardless of portal placement. Reading DOM order keeps arrow
 * navigation and typeahead aligned after `@for` reorders items.
 */
export abstract class UiDropdownMenuController {
    readonly pendingFocus = signal<UiDropdownMenuOpenFocusMode>('none');
    private readonly itemRegistry = new UiItemRegistry<UiDropdownMenuRegisteredItem>();
    protected readonly items = this.itemRegistry.items;
    protected readonly highlightedItemId = signal<string | null>(null);
    private readonly children = new Set<UiDropdownMenuContext>();
    private panel: HTMLElement | null = null;
    private search = '';
    private lastSearchTime = 0;
    private transitOrigin: { readonly x: number; readonly y: number } | null = null;
    private transitUntil = 0;

    /**
     * Returns this level's keyboard wrapping setting or inherits it from the parent.
     */
    abstract loop(): boolean;

    /**
     * Returns the active anchor used to determine event ownership.
     */
    abstract getTriggerElement(): HTMLElement | null;

    /**
     * Checks whether this level is effectively open, including parent branch availability.
     */
    abstract isOpen(): boolean;

    /**
     * Closes the level using the requested focus return and ancestor dismissal policies.
     */
    abstract closeMenu(options?: { restoreFocus?: boolean; closeParents?: boolean }): void;

    /**
     * Restores the sequential navigation starting point when Tab leaves the tree.
     */
    getRootTriggerElement(): HTMLElement | null {
        return this.getTriggerElement();
    }

    /**
     * Updates the index in constant time and batches registrations into one lazy snapshot.
     * Reusing an ID preserves its position on replacement.
     */
    registerItem(item: UiDropdownMenuRegisteredItem): void {
        this.itemRegistry.register(item);
    }

    /**
     * Removes an indexed item without copying the remaining collection and clears its
     * highlight.
     */
    unregisterItem(id: string): void {
        this.itemRegistry.unregister(id);
        if (this.highlightedItemId() === id) {
            this.highlightedItemId.set(null);
        }
    }

    /**
     * Takes one snapshot of available items in actual panel DOM order. Reordering tracked nodes
     * requires no reregistration. Only manually registered items outside the panel use the
     * legacy document order comparison.
     *
     * @returns Fresh list of available items without measuring DOM sizes or styles.
     */
    getNavigableItems(): UiDropdownMenuRegisteredItem[] {
        const items = this.items().filter((item) => this.isNavigableItem(item));
        const ordered = snapshotItemsInDomOrder(items, this.panel, (item) => item.element);
        if (ordered) return [...ordered];
        return items.sort((first, second) => {
            const position = first.element.compareDocumentPosition(second.element);
            return position & 1 ? 0 : position & 4 ? -1 : position & 2 ? 1 : 0;
        });
    }

    /**
     * Checks current availability without sorting or snapshotting the whole menu.
     * @param item Registered item whose disabled state or DOM may change.
     * @returns Whether this item can be highlighted, focused, or activated.
     */
    private isNavigableItem(item: UiDropdownMenuRegisteredItem): boolean {
        return !item.disabled() && !item.element.closest('[hidden], [inert]');
    }

    /**
     * Checks the item's highlight without scanning the collection.
     */
    isItemHighlighted(id: string): boolean {
        return this.highlightedItemId() === id;
    }

    /**
     * Highlights an available item and closes an adjacent submenu branch. The caller controls
     * focus because mouse and keyboard interactions differ.
     */
    setHighlightedItem(id: string | null): void {
        const item = id === null ? null : this.itemRegistry.get(id);
        if (id !== null && (!item || !this.isNavigableItem(item))) {
            return;
        }
        this.highlightedItemId.set(item?.id ?? null);
        for (const child of this.children) {
            if (child.isOpen() && child.getTriggerElement() !== item?.element) {
                child.closeMenu({ restoreFocus: false });
            }
        }
    }

    /**
     * Highlights the first item for Home and initial opening with Arrow Down.
     */
    highlightFirstItem(): void {
        this.setHighlightedItem(this.getNavigableItems()[0]?.id ?? null);
    }

    /**
     * Highlights the last item for End and initial opening with Arrow Up.
     */
    highlightLastItem(): void {
        this.setHighlightedItem(this.getNavigableItems().at(-1)?.id ?? null);
    }

    /**
     * Moves focus to the next available item in the requested direction, honoring `loop`.
     */
    moveHighlighted(step: 1 | -1): void {
        const items = this.getNavigableItems();
        if (!items.length) {
            this.highlightedItemId.set(null);
            return;
        }
        const current = items.findIndex((item) => item.id === this.highlightedItemId());
        const next = current < 0 ? (step === 1 ? 0 : items.length - 1) : current + step;
        const index = this.loop()
            ? (next + items.length) % items.length
            : Math.max(0, Math.min(items.length - 1, next));
        const item = items[index];
        if (item) {
            this.setHighlightedItem(item.id);
            item.focus();
            this.scrollItemIntoView(item.element);
        }
    }

    /**
     * Focuses the highlighted item without scrolling the outer page. Keyboard navigation
     * scrolls only this panel. Hover leaves scrolling to the user so the item stays under the
     * pointer.
     */
    focusHighlightedItem(options: { scroll?: boolean } = {}): void {
        const id = this.highlightedItemId();
        const item = id === null ? undefined : this.itemRegistry.get(id);
        if (!item || !this.isNavigableItem(item)) {
            return;
        }
        item.focus();
        if (options.scroll !== false) {
            this.scrollItemIntoView(item.element);
        }
    }

    /**
     * Activates the highlighted item through its registered action.
     */
    selectHighlightedItem(): void {
        const id = this.highlightedItemId();
        const item = id === null ? undefined : this.itemRegistry.get(id);
        if (item && this.isNavigableItem(item)) item.select();
    }

    /**
     * Determines whether typeahead is still active. A space within 500 ms extends the search.
     * After a pause it activates the item. Check the deadline on the next keypress without a
     * separate timer.
     */
    isSearchActive(): boolean {
        return this.search.length > 0 && Date.now() - this.lastSearchTime <= 500;
    }

    /**
     * Searches labels while excluding shortcut text. Repeated presses of the same letter cycle
     * through matches. A pause longer than 500 ms starts a new search.
     */
    searchByKey(event: KeyboardEvent): void {
        if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) {
            return;
        }
        const now = Date.now();
        this.search = now - this.lastSearchTime > 500 ? event.key : this.search + event.key;
        this.lastSearchTime = now;
        const normalized = this.search.toLocaleLowerCase();
        const query = [...normalized].every((letter) => letter === normalized[0])
            ? (normalized[0] ?? '')
            : normalized;
        const items = this.getNavigableItems();
        const current = items.findIndex((item) => this.isItemHighlighted(item.id));
        for (let offset = query.length > 1 ? 0 : 1; offset <= items.length; offset++) {
            const item = items[(current + offset + items.length) % items.length];
            if (!item) {
                continue;
            }
            const label = item.textValue?.() ?? item.element.textContent ?? '';
            if (label.trim().toLocaleLowerCase().startsWith(query)) {
                event.preventDefault();
                this.setHighlightedItem(item.id);
                item.focus();
                this.scrollItemIntoView(item.element);
                return;
            }
        }
    }

    /**
     * Consumes the initial focus request once per opening.
     * @returns Target chosen by the trigger. Subsequent synchronization leaves focus in place.
     */
    consumePendingOpenFocusMode(): UiDropdownMenuOpenFocusMode {
        const mode = this.pendingFocus();
        this.pendingFocus.set('none');
        return mode;
    }

    /**
     * Stores the current panel and chooses an initial focus target on open. Resolve the first
     * or last item from one snapshot of actual DOM order.
     * @param panel Open panel, or `null` when exit starts.
     * @param focus One-time target. Registration preserves focus when no target was requested.
     */
    registerPanel(panel: HTMLElement | null, focus: UiDropdownMenuOpenFocusMode = 'none'): void {
        this.panel = panel;
        if (!panel || focus === 'none') return;
        if (focus !== 'panel') {
            const items = this.getNavigableItems();
            const item = focus === 'first' ? items[0] : items.at(-1);
            this.setHighlightedItem(item?.id ?? null);
            if (item) {
                this.focusHighlightedItem();
                return;
            }
        }
        panel.focus({ preventScroll: true });
    }

    /**
     * Returns only the active panel. A closing layer no longer accepts input.
     */
    getPanelElement(): HTMLElement | null {
        return this.panel;
    }

    /**
     * Links a submenu to its parent independently of the DOM portal.
     */
    registerChild(child: UiDropdownMenuContext): void {
        this.children.add(child);
    }

    /**
     * Releases the destroyed branch reference.
     */
    unregisterChild(child: UiDropdownMenuContext): void {
        this.children.delete(child);
    }

    /**
     * Checks whether a node belongs to the current panel, trigger, or a child branch.
     */
    containsNode(node: Node): boolean {
        return (
            this.getTriggerElement()?.contains(node) === true ||
            this.panel?.contains(node) === true ||
            [...this.children].some((child) => child.containsNode(node))
        );
    }

    /**
     * Records where the pointer left for a submenu. Expire the movement corridor promptly so
     * stale trajectories cannot block later selection of adjacent items.
     */
    beginPointerTransit(event: PointerEvent): void {
        this.transitOrigin = { x: event.clientX, y: event.clientY };
        this.transitUntil = Date.now() + 400;
    }

    /**
     * Highlights the item under the mouse unless the pointer is headed into an open branch.
     * Touch events leave focus unchanged before the press is handled. Repeated hover uses the
     * index and preserves existing focus.
     */
    highlightFromPointer(id: string, event: PointerEvent): void {
        if (event.pointerType !== 'mouse') {
            return;
        }
        if (this.transitOrigin && Date.now() < this.transitUntil) {
            for (const child of this.children) {
                const panel = child.getPanelElement();
                if (
                    panel &&
                    child.isOpen() &&
                    isPointerInTransit(
                        this.transitOrigin,
                        { x: event.clientX, y: event.clientY },
                        panel.getBoundingClientRect(),
                    )
                ) {
                    return;
                }
            }
        }
        this.transitOrigin = null;
        const item = this.itemRegistry.get(id);
        if (!item || !this.isNavigableItem(item)) return;
        this.setHighlightedItem(id);
        // Moving over the same button skips another native focus call because `onFocus` already
        // synchronized the highlight.
        if (item.element.ownerDocument.activeElement !== item.element) item.focus();
    }

    /**
     * Reveals the selected item inside the current scrollable menu panel.
     *
     * Focus with `preventScroll` protects the page and parent dialog, so scroll this panel
     * separately. Account for the opening scale animation. DOMRect coordinates already include
     * transforms, while `scrollTop`, `clientHeight`, and border width use layout coordinates.
     * Padding leaves clearance at rounded edges.
     */
    private scrollItemIntoView(element: HTMLElement): void {
        const panel = this.panel;
        if (!panel || !panel.contains(element) || panel.clientHeight <= 0) {
            return;
        }
        const panelRect = panel.getBoundingClientRect();
        const itemRect = element.getBoundingClientRect();
        const scale = panel.offsetHeight > 0 ? panelRect.height / panel.offsetHeight : 1;
        if (scale <= 0) {
            return;
        }
        const style = panel.ownerDocument.defaultView?.getComputedStyle(panel);
        const paddingTop = Number.parseFloat(style?.paddingTop ?? '') || 0;
        const paddingBottom = Number.parseFloat(style?.paddingBottom ?? '') || 0;
        const visibleTop = panelRect.top + (panel.clientTop + paddingTop) * scale;
        const visibleBottom = panelRect.top + (panel.clientTop + panel.clientHeight - paddingBottom) * scale;
        if (itemRect.top < visibleTop) {
            panel.scrollTop += (itemRect.top - visibleTop) / scale;
        } else if (itemRect.bottom > visibleBottom) {
            panel.scrollTop += Math.min(itemRect.bottom - visibleBottom, itemRect.top - visibleTop) / scale;
        }
    }

    /**
     * Closes child branches and clears transient navigation state.
     */
    protected resetNavigation(): void {
        for (const child of this.children) {
            child.closeMenu({ restoreFocus: false });
        }
        this.highlightedItemId.set(null);
        this.search = '';
        this.transitOrigin = null;
    }
}
