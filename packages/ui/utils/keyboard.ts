import { isUiReplay } from './activation';

/**
 * Controls that handle arrows, Home, and End themselves. A plain button can be a managed list
 * item, so leave it out.
 */
const KEYBOARD_OWNER_SELECTOR = [
    'input', 'textarea', 'select',
    '[contenteditable]:not([contenteditable="false"])',
    '[role="textbox"]', '[role="combobox"]', '[role="spinbutton"]',
    '[role="slider"]', '[role="listbox"]', '[role="menu"]',
    '[role="tree"]', '[role="grid"]', '[role="tablist"]',
    '[data-ui-keyboard-navigation-ignore]',
].join(', ');

/**
 * Let the container navigate only if a nested control does not own the keystroke. Use composedPath
 * across shadow roots and nodeType to avoid browser globals during SSR or across windows.
 * Angular cannot reconstruct the original composed path during replay. Check ownership
 * against the surviving target and its nearest keyboard control in the same document.
 */
export function ownsContainerNavigation(event: KeyboardEvent, container: HTMLElement): boolean {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229
        || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return false;
    }

    if (isUiReplay(event)) {
        const element = container.ownerDocument.defaultView?.Element;
        if (!element || !(event.target instanceof element) || !container.contains(event.target)) {
            return false;
        }
        const owner = event.target.closest(KEYBOARD_OWNER_SELECTOR);
        return !owner || owner === container || !container.contains(owner);
    }

    for (const target of event.composedPath()) {
        if (target === container) {
            break;
        }
        if (typeof target === 'object' && target !== null && 'nodeType' in target
            && target.nodeType === 1 && (target as Element).matches(KEYBOARD_OWNER_SELECTOR)) {
            return false;
        }
    }

    return true;
}
