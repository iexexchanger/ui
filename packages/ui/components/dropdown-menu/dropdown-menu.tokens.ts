import { InjectionToken } from '@angular/core';

/**
 * Sets initial focus for the opening menu level. `none` preserves current focus when hovering
 * opens a branch.
 */
export type UiDropdownMenuOpenFocusMode = 'none' | 'panel' | 'first' | 'last';

/**
 * Describes an item registered at one menu level. Read availability and label during
 * interaction to honor signal inputs without reregistering or disrupting navigation order.
 */
export interface UiDropdownMenuRegisteredItem {
    /**
     * Stable ID linking item registration to its highlight.
     */
    id: string;

    /**
     * Native element used for DOM ordering, focus, and local scrolling.
     */
    element: HTMLElement;

    /**
     * Reports whether the item is blocked, including its hidden state.
     */
    disabled: () => boolean;

    /**
     * Focuses the item without scrolling the outer page or parent dialog.
     */
    focus: () => void;

    /**
     * Performs the item's standard action, including selection cancellation and tree dismissal.
     */
    select: () => void;

    /**
     * Explicit typeahead label excluding the keyboard shortcut.
     */
    readonly textValue?: () => string;
}

/**
 * Connects items and child branches to their owning menu level through DI. The logical
 * hierarchy survives separate panel portals.
 */
export interface UiDropdownMenuContext {
    /**
     * Returns the active anchor for positioning and restoring focus.
     */
    getTriggerElement(): HTMLElement | null;

    /**
     * Returns the original trigger for exiting the entire menu tree with Tab.
     */
    getRootTriggerElement(): HTMLElement | null;

    /**
     * Returns only the current level's open, interactive panel.
     */
    getPanelElement(): HTMLElement | null;

    /**
     * Registers the panel after rendering or unregisters it when closing begins.
     */
    registerPanel(panel: HTMLElement | null): void;

    /**
     * Links a child branch to its parent independently of physical DOM placement.
     */
    registerChild(child: UiDropdownMenuContext): void;

    /**
     * Releases the removed branch so outside event checks ignore it.
     */
    unregisterChild(child: UiDropdownMenuContext): void;

    /**
     * Checks whether a node belongs to the anchor, panel, or any child branch.
     */
    containsNode(node: Node): boolean;

    /**
     * Allows navigation to wrap from the last item to the first and back.
     */
    loop(): boolean;

    /**
     * Focuses the highlighted item and scrolls this panel if needed. On hover, `scroll=false`
     * keeps content under the pointer stationary.
     */
    focusHighlightedItem(options?: { scroll?: boolean }): void;

    /**
     * Distinguishes a space in a typeahead query from a selection command.
     */
    isSearchActive(): boolean;

    /**
     * Finds an available item by prefix and scrolls it into view.
     */
    searchByKey(event: KeyboardEvent): void;

    /**
     * Records the start of a short grace period for pointer travel into the child panel.
     */
    beginPointerTransit(event: PointerEvent): void;

    /**
     * Updates mouse highlighting without interrupting diagonal movement into a submenu.
     */
    highlightFromPointer(id: string, event: PointerEvent): void;

    /**
     * Returns the panel ID for the trigger's ARIA reference.
     */
    getContentId(): string;

    /**
     * Returns the effective state after accounting for the parent branch and disabled state.
     */
    isOpen(): boolean;

    /**
     * Opens the menu.
     *
     * @param options Opening options.
     */
    openMenu(options?: { focus?: UiDropdownMenuOpenFocusMode }): void;

    /**
     * Closes the menu.
     *
     * @param options Dismissal options.
     */
    closeMenu(options?: { restoreFocus?: boolean; closeParents?: boolean }): void;

    /**
     * Adds a navigable item without duplicating its ID.
     *
     * @param item Native element and current actions for the registered item.
     */
    registerItem(item: UiDropdownMenuRegisteredItem): void;

    /**
     * Removes the item from navigation and clears its highlight.
     *
     * @param id ID of the item being destroyed.
     */
    unregisterItem(id: string): void;

    /**
     * Returns available items in current DOM order, excluding hidden entries.
     */
    getNavigableItems(): UiDropdownMenuRegisteredItem[];

    /**
     * Checks whether navigation currently highlights this item.
     *
     * @param id ID of the item to check.
     */
    isItemHighlighted(id: string): boolean;

    /**
     * Highlights an available item and closes the open sibling branch.
     *
     * @param id Item ID, or `null` to clear the highlight.
     */
    setHighlightedItem(id: string | null): void;

    /**
     * Highlights the first available item for Home and opening with Arrow Down.
     */
    highlightFirstItem(): void;

    /**
     * Highlights the last available item for End and opening with Arrow Up.
     */
    highlightLastItem(): void;

    /**
     * Moves focus to an adjacent available item, honoring `loop`.
     *
     * @param step Movement direction.
     */
    moveHighlighted(step: 1 | -1): void;

    /**
     * Invokes the highlighted item's registered action.
     */
    selectHighlightedItem(): void;
}
/**
 * Context token for items and nested branches at this menu level.
 */
export const UI_DROPDOWN_MENU_CONTEXT = new InjectionToken<UiDropdownMenuContext>('UI_DROPDOWN_MENU_CONTEXT');
