import type {UiNavigationMenuRect} from './navigation-menu.layout';

/** Elements eligible to receive keyboard focus from the navigation menu. */
const menuControlSelector = 'a[href], button, [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

/** Scale of local CSS coordinates relative to screen coordinates. */
export interface UiNavigationMenuScale {
    readonly x: number;
    readonly y: number;
}

/**
 * Returns available controls in the current panel in DOM order. Excludes independent nested menus,
 * hidden branches, and disabled actions. Checks computed styles for responsive classes that hide
 * elements without a `hidden` attribute.
 */
export function getNavigationMenuControls(panel: HTMLElement): HTMLElement[] {
    return [...panel.querySelectorAll<HTMLElement>(menuControlSelector)].filter((element) => {
        if (element.closest('[role="menu"]') !== panel
            || element.matches(':disabled, [aria-disabled="true"]')
            || element.closest('[hidden], [inert], [aria-hidden="true"]')) {
            return false;
        }

        let ancestor: HTMLElement | null = element;
        while (ancestor && ancestor !== panel) {
            const style = ancestor.ownerDocument.defaultView?.getComputedStyle(ancestor);
            if (style?.display === 'none' || style?.visibility === 'hidden') {
                return false;
            }
            ancestor = ancestor.parentElement;
        }
        return true;
    });
}

/** Moves focus without making the page jump and scrolls only if needed. */
export function focusNavigationMenuControl(element: HTMLElement | undefined): void {
    element?.focus({preventScroll: true});
    element?.scrollIntoView({block: 'nearest', inline: 'nearest'});
}

/**
 * Detects embedded editors, including descendants of editable regions. Empty `contenteditable` and
 * `plaintext-only` enable editing just like `true`. An explicit `false` alone does not make an
 * ordinary element an editor.
 *
 * @param target Element where the keyboard event originated.
 * @returns Whether the editor should handle the keys instead of menu navigation.
 */
export function isNavigationMenuEditor(target: EventTarget | null): boolean {
    return !!target && 'closest' in target && typeof target.closest === 'function'
        && !!(target as Element).closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]');
}

/**
 * Computes scale from fractional CSS dimensions. `offsetWidth` rounds to an integer, visibly
 * misaligning the indicator on narrow buttons or at fractional font sizes.
 */
export function getNavigationMenuScale(element: HTMLElement, rect: UiNavigationMenuRect): UiNavigationMenuScale {
    const style = element.ownerDocument.defaultView?.getComputedStyle(element);
    if (!style) {
        return {x: 1, y: 1};
    }
    const borderBox = style.boxSizing === 'border-box';
    const width = readCssDimension(style.width) + (borderBox ? 0
        : readCssDimension(style.paddingLeft) + readCssDimension(style.paddingRight)
            + readCssDimension(style.borderLeftWidth) + readCssDimension(style.borderRightWidth));
    const height = readCssDimension(style.height) + (borderBox ? 0
        : readCssDimension(style.paddingTop) + readCssDimension(style.paddingBottom)
            + readCssDimension(style.borderTopWidth) + readCssDimension(style.borderBottomWidth));
    return {x: width > 0 ? rect.width / width : 1, y: height > 0 ? rect.height / height : 1};
}

/** Reads a computed dimension without producing `NaN` for `auto` or empty values. */
function readCssDimension(value: string): number {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Intersects the viewport with clipping ancestors, including scroll containers. A fixed header
 * leaves normal flow. Ancestors beyond it constrain the panel only if they establish its
 * containing block.
 */
export function getNavigationMenuBoundary(panel: HTMLElement, viewport: UiNavigationMenuRect): UiNavigationMenuRect {
    let left = viewport.left;
    let right = viewport.left + viewport.width;
    let top = viewport.top;
    let bottom = viewport.top + viewport.height;
    let ancestor = panel.parentElement;
    while (ancestor) {
        const style = ancestor.ownerDocument.defaultView?.getComputedStyle(ancestor);
        if (style) {
            const clipsX = /hidden|clip|auto|scroll/.test(style.overflowX);
            const clipsY = /hidden|clip|auto|scroll/.test(style.overflowY);
            if (clipsX || clipsY) {
                const rect = ancestor.getBoundingClientRect();
                if (clipsX) {
                    left = Math.max(left, rect.left);
                    right = Math.min(right, rect.right);
                }
                if (clipsY) {
                    top = Math.max(top, rect.top);
                    bottom = Math.min(bottom, rect.bottom);
                }
            }
            if (style.position === 'fixed') {
                break;
            }
        }
        ancestor = ancestor.parentElement;
    }
    const width = Math.max(0, right - left);
    const height = Math.max(0, bottom - top);
    const marginX = Math.min(16, width / 2);
    const marginY = Math.min(16, height / 2);
    return {
        left: left + marginX,
        top: top + marginY,
        width: width - marginX * 2,
        height: height - marginY * 2,
    };
}
