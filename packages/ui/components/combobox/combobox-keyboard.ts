import { isUiReplay } from '../../utils/activation';
import type { UiComboboxContext } from './combobox.tokens';

/**
 * Permits data actions while the list is visible. During rapid input, the current row may still be
 * outside the rendered window.
 *
 * @param combobox Active field or panel context.
 * @returns `false` when the virtual panel reports that the list is absent. Contexts without list
 *     registration retain existing navigation.
 */
function canNavigateList(combobox: UiComboboxContext): boolean {
    return !combobox.virtualScroll?.() || combobox.getAriaControls?.() !== null;
}

/**
 * Shares navigation across the regular input, chip input, and separate search panel. Leave IME,
 * system shortcuts, and text caret movement with Home and End to the browser. Highlighting options
 * never moves DOM focus out of the input. Key code 229 guards the final IME Enter even after
 * `isComposing` becomes false. Removing a virtual list pauses navigation and selection until it
 * remounts. Escape and Tab remain available. Replayed keys belong to the native draft and
 * cannot select a newly mounted option or remove a chip.
 *
 * @param event Key event from the field or focusable panel.
 * @param combobox Current combobox context.
 * @param editable Whether to preserve native caret movement in a text input.
 */
export function handleComboboxKeydown(
    event: KeyboardEvent,
    combobox: UiComboboxContext,
    editable = event.target instanceof HTMLInputElement,
): void {
    if (
        isUiReplay(event) ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        combobox.isDisabled() ||
        combobox.isReadonly?.()
    ) {
        return;
    }
    switch (event.key) {
        case 'ArrowDown':
        case 'ArrowUp': {
            event.preventDefault();
            const forward = event.key === 'ArrowDown';
            if (!combobox.isOpen()) {
                combobox.openCombobox({
                    focus: forward ? 'first-active-descendant' : 'last-active-descendant',
                });
            } else if (canNavigateList(combobox)) {
                combobox.moveHighlighted(forward ? 1 : -1, { focus: !editable });
            }
            break;
        }
        case 'Home':
        case 'End':
            if (!editable && combobox.isOpen() && canNavigateList(combobox)) {
                event.preventDefault();
                if (event.key === 'Home') {
                    combobox.highlightFirstItem();
                } else {
                    combobox.highlightLastItem();
                }
                if (combobox.focusHighlightedItem) {
                    combobox.focusHighlightedItem();
                } else {
                    combobox
                        .getVisibleItems()
                        .find((item) => combobox.isItemHighlighted(item.id))
                        ?.focus();
                }
            }
            break;
        case 'Enter': {
            if (!combobox.isOpen()) {
                return;
            }
            event.preventDefault();
            if (!canNavigateList(combobox)) {
                return;
            }
            if (combobox.selectHighlightedItem) {
                combobox.selectHighlightedItem();
                return;
            }
            const item = combobox
                .getVisibleItems()
                .find((candidate) => combobox.isItemHighlighted(candidate.id));
            if (item && !item.disabled()) {
                combobox.selectValue(item.value());
            }
            break;
        }
        case 'Escape':
            if (combobox.isOpen()) {
                event.preventDefault();
                event.stopPropagation();
                combobox.closeCombobox({ restoreFocus: true });
            }
            break;
        case 'Tab':
            if (combobox.isOpen()) {
                const insidePopup =
                    event.target instanceof Element && !!event.target.closest('[data-ui-combobox-overlay]');
                combobox.closeCombobox();
                if (insidePopup) {
                    combobox.focusTrigger();
                }
            }
            break;
        case 'Backspace':
            if (editable && !combobox.getSearchValue() && combobox.isMultiple()) {
                const value = combobox.getSelectedValues().at(-1);
                if (value !== undefined) {
                    event.preventDefault();
                    combobox.removeValue(value);
                }
            }
            break;
    }
}
