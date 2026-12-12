import type { UiDropdownMenuContext } from './dropdown-menu.tokens';

/**
 * Returns the typeahead label for all three menu item variants. An explicit string, including
 * an empty one, takes precedence. Skip only projected shortcut subtrees so matching words in
 * the label itself remain searchable.
 *
 * @param element Registered item button or link.
 * @param explicitText Caller-supplied search label, or `null` to read the DOM.
 * @returns Search label with internal whitespace preserved.
 */
export function getDropdownMenuItemText(element: HTMLElement, explicitText: string | null): string {
    if (explicitText !== null) {
        return explicitText;
    }
    const shortcuts = element.querySelectorAll('[data-slot="dropdown-menu-shortcut"]');
    if (!shortcuts.length) {
        return (element.textContent ?? '').trim();
    }
    const excluded = new Set<Node>(shortcuts);
    const parts: string[] = [];

    /**
     * Collects text in DOM order, including nested label markup.
     * @param node Current projected node.
     */
    function appendText(node: Node): void {
        if (excluded.has(node)) {
            return;
        }
        if (node.nodeType === node.TEXT_NODE || node.nodeType === node.CDATA_SECTION_NODE) {
            parts.push(node.nodeValue ?? '');
            return;
        }
        node.childNodes.forEach(appendText);
    }

    appendText(element);
    return parts.join('').trim();
}

/**
 * Handles keyboard input for the current menu level.
 *
 * Leave events from nested controls to their owners. Tab restores the original navigation
 * starting point before the browser advances focus. Escape closes the tree, while the back
 * arrow closes only the current branch. Space continues an active typeahead search. Modified
 * Enter preserves native link behavior, including opening a new tab. Editor detection covers
 * descendants and all valid `contenteditable` values while allowing Shift for uppercase
 * typeahead.
 *
 * @param menu Context of the open menu level and its registered items.
 * @param event Bubbling native keyboard event.
 * @param nested Whether the back arrow can close this submenu.
 * @param direction Current panel direction used to interpret horizontal arrows.
 */
export function handleDropdownMenuKeydown(
    menu: UiDropdownMenuContext,
    event: KeyboardEvent,
    nested: boolean,
    direction: 'ltr' | 'rtl',
): void {
    if (event.defaultPrevented || event.isComposing) {
        return;
    }
    const target = event.target;
    if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]') &&
        event.key !== 'Escape' &&
        event.key !== 'Tab'
    ) {
        return;
    }
    if (nested && event.key === (direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft')) {
        event.preventDefault();
        event.stopPropagation();
        menu.closeMenu({ restoreFocus: true });
        return;
    }
    switch (event.key) {
        case 'ArrowDown':
        case 'ArrowUp':
            event.preventDefault();
            menu.moveHighlighted(event.key === 'ArrowDown' ? 1 : -1);
            break;
        case 'Home':
        case 'End':
            event.preventDefault();
            if (event.key === 'Home') {
                menu.highlightFirstItem();
            } else {
                menu.highlightLastItem();
            }
            menu.focusHighlightedItem();
            break;
        case 'Enter':
            if (
                target instanceof HTMLElement &&
                target.closest('a[href]') &&
                (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
            ) {
                return;
            }
            event.preventDefault();
            menu.selectHighlightedItem();
            break;
        case ' ':
            event.preventDefault();
            if (menu.isSearchActive()) {
                menu.searchByKey(event);
            } else {
                menu.selectHighlightedItem();
            }
            break;
        case 'Escape':
            event.preventDefault();
            event.stopPropagation();
            menu.closeMenu({ restoreFocus: true, closeParents: true });
            break;
        case 'Tab':
            menu.getRootTriggerElement()?.focus({ preventScroll: true });
            menu.closeMenu({ restoreFocus: false, closeParents: true });
            break;
        default:
            menu.searchByKey(event);
    }
}
