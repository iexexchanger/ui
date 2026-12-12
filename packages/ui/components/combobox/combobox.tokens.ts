import type { UiVirtualListEntry } from '../../utils/virtual-list';
import type { UiListDensity } from '../../utils/list-density';
import { InjectionToken } from '@angular/core';

import type { UiComboboxOpenFocusMode } from './combobox.types';

/**
 * Internal representation of a registered list option.
 */
export interface UiComboboxRegisteredItem {
    /**
     * Internal option ID.
     */
    readonly id: string;

    /**
     * DOM element for this option.
     */
    readonly element: HTMLElement;

    /**
     * Value represented by this option.
     */
    readonly value: () => string;

    /**
     * Display label for the option.
     */
    readonly label: () => string;

    /**
     * Additional keywords for matching this option.
     */
    readonly keywords: () => string[];

    /**
     * Whether the option is disabled.
     */
    readonly disabled: () => boolean;

    /**
     * ID of the option's parent group.
     */
    readonly groupId: string | null;
    /** Reads the current group ID. Optional for compatibility with custom registrations. */
    readonly getGroupId?: () => string | null;

    /**
     * Moves focus to the option.
     */
    readonly focus: () => void;

    /**
     * Scrolls the option into view without moving DOM focus. Optional for compatibility with custom
     * contexts and item registrations.
     */
    readonly scrollIntoView?: () => void;
}

/**
 * Shared combobox context.
 */
export interface UiComboboxContext {
    /**
     * Optional virtual list capabilities. Custom contexts without these methods use projected
     * content and native button focus.
     */
    virtualScroll?(): boolean;
    getVirtualItems?(): readonly UiVirtualListEntry[];
    getHighlightedItemId?(): string | null;
    getActiveDescendantId?(): string | null;
    hasVisibleItems?(): boolean;
    focusHighlightedItem?(): void;
    selectHighlightedItem?(): void;

    /**
     * Shared density for option rows and panel padding.
     */
    getDensity?(): UiListDensity;
    /**
     * Optional form and anchor methods keep custom contexts compatible while allowing the input and
     * positioning anchor to differ.
     */
    getRootId?(): string;
    isReadonly?(): boolean;
    isInvalid?(): boolean;
    isRequired?(): boolean;
    getDescribedBy?(): string | null;
    getDisplayValue?(): string;
    registerInput?(element: HTMLInputElement | null, insidePopup?: boolean): void;
    registerPanel?(panel: HTMLElement | null): void;
    /** Tracks the built-in list's lifetime. Custom contexts may omit registration. */
    registerList?(list: HTMLElement): void;
    unregisterList?(list: HTMLElement): void;
    onFocusOut?(event: FocusEvent): void;

    /**
     * Returns the content ID.
     */
    getContentId(): string;

    /** Supplies an ARIA reference only while the active list is mounted. */
    getAriaControls?(): string | null;

    /**
     * Whether the combobox is open.
     */
    isOpen(): boolean;

    /**
     * Opens the combobox.
     *
     * @param options Initial focus and opening preferences.
     */
    openCombobox(options?: { focus?: UiComboboxOpenFocusMode }): void;

    /**
     * Closes the combobox.
     *
     * @param options Closing preferences.
     */
    closeCombobox(options?: { restoreFocus?: boolean }): void;

    /**
     * Toggles the combobox.
     *
     * @param options Preferences to apply when opening.
     */
    toggleCombobox(options?: { focus?: UiComboboxOpenFocusMode }): void;

    /**
     * Registers the panel trigger.
     *
     * @param element Trigger DOM element.
     */
    registerTrigger(element: HTMLElement): void;

    /**
     * Unregisters the panel trigger.
     *
     * @param element Previously registered DOM element.
     */
    unregisterTrigger(element: HTMLElement): void;

    /**
     * Returns the element that opens the panel.
     */
    getTriggerElement(): HTMLElement | null;

    /**
     * Focuses the trigger or input when available.
     */
    focusTrigger(): void;

    /**
     * Checks whether an outside click should close the list.
     *
     * @param event Mouse event to inspect.
     */
    shouldCloseFromOutsidePointer(event: MouseEvent): boolean;

    /**
     * Returns the current search query.
     */
    getSearchValue(): string;

    /**
     * Updates the search query.
     *
     * @param value New search text.
     */
    setSearchValue(value: string): void;

    /**
     * Clears the search query.
     */
    clearSearch(): void;

    /**
     * Returns the placeholder for the input or trigger.
     */
    getPlaceholder(): string;

    /**
     * Returns the search field placeholder.
     */
    getSearchPlaceholder(): string;

    /**
     * Whether multiple selection is enabled.
     */
    isMultiple(): boolean;

    /**
     * Whether the combobox is disabled.
     */
    isDisabled(): boolean;

    /**
     * Whether the combobox root allows the clear button.
     */
    isClearable(): boolean;

    /**
     * Whether the selection contains any values.
     */
    hasSelection(): boolean;

    /**
     * Clears all selected values.
     */
    clearSelection(): void;

    /**
     * Selects or toggles an option.
     *
     * @param value Option value to apply.
     */
    selectValue(value: string): void;

    /**
     * Removes a selected option.
     *
     * @param value Option value to remove.
     */
    removeValue(value: string): void;

    /**
     * Checks whether an option is selected.
     *
     * @param value Option value to check.
     */
    isSelected(value: string): boolean;

    /**
     * Returns the label for single selection.
     */
    getSelectedLabel(): string | null;

    /**
     * Returns selected labels in multiple selection mode.
     */
    getSelectedLabels(): string[];

    /**
     * Returns selected values in multiple selection mode.
     */
    getSelectedValues(): string[];

    /**
     * Registers an option.
     *
     * @param item Option registration.
     */
    registerItem(item: UiComboboxRegisteredItem): void;

    /**
     * Removes an option and restores lost focus to the input if necessary.
     *
     * @param id Internal option ID.
     * @param restoreFocus Whether the departing item last held native focus.
     */
    unregisterItem(id: string, restoreFocus?: boolean): void;

    /**
     * Returns all visible options.
     */
    getVisibleItems(): readonly UiComboboxRegisteredItem[];

    /**
     * Checks an option's visibility.
     *
     * @param itemId Option ID.
     */
    isItemVisible(itemId: string): boolean;

    /**
     * Checks whether a group has visible options.
     *
     * @param groupId Group ID.
     */
    hasVisibleItemsInGroup(groupId: string): boolean;

    /**
     * Checks whether an option is highlighted.
     *
     * @param itemId Option ID.
     */
    isItemHighlighted(itemId: string): boolean;

    /**
     * Sets the highlighted option.
     *
     * @param itemId Option ID, or `null` to clear it.
     */
    setHighlightedItem(itemId: string | null): void;

    /**
     * Highlights the first option.
     */
    highlightFirstItem(): void;

    /**
     * Highlights the last option.
     */
    highlightLastItem(): void;

    /**
     * Moves the highlight between options.
     *
     * @param step Direction of travel.
     */
    moveHighlighted(step: 1 | -1, options?: { focus?: boolean }): void;

    /**
     * Returns and clears the pending focus mode.
     */
    consumePendingOpenFocusMode(): UiComboboxOpenFocusMode;
}

/**
 * Injection token for the combobox context.
 */
export const UI_COMBOBOX_CONTEXT = new InjectionToken<UiComboboxContext>('UI_COMBOBOX_CONTEXT');

/**
 * Marks a search input inside a portal with a separate external trigger. The input receives focus
 * while the trigger remains the positioning anchor.
 */
export const UI_COMBOBOX_POPUP = new InjectionToken<boolean>('UI_COMBOBOX_POPUP');
