import { InjectionToken } from '@angular/core';
import type { Signal } from '@angular/core';

/**
 * Keep both arrows centered in the same space. The panel sets the height for the current
 * density so keyboard scrolling and the visible controls use the same bounds.
 */
export const SELECT_SCROLL_BUTTON_CLASSES =
    'absolute inset-x-0 z-10 flex h-(--ui-select-scroll-height) cursor-default items-center justify-center bg-popover text-popover-foreground';

/**
 * Connects scroll buttons to the panel without circular component imports. Their state reflects the
 * actual scroll position, regardless of the number of items.
 */
export interface UiSelectScrollController {
    readonly canScrollUp: Signal<boolean>;
    readonly canScrollDown: Signal<boolean>;
    startScrolling(direction: -1 | 1): void;
    stopScrolling(): void;
}

/**
 * Scopes the context to the lifetime of SelectContent.
 */
export const UI_SELECT_SCROLL_CONTROLLER = new InjectionToken<UiSelectScrollController>(
    'UI_SELECT_SCROLL_CONTROLLER',
);

/**
 * Reads layout height before the panel's opening transform. A control with `display: none`
 * still has a computed CSS height even though its bounding box is empty.
 *
 * @param element Element to measure in this panel.
 * @param fallback Height without CSS layout, for example in jsdom.
 * @returns Finite, nonnegative height in CSS pixels.
 */
export function measureSelectHeight(element: HTMLElement, fallback: number): number {
    const view = element.ownerDocument.defaultView;
    const height = view?.getComputedStyle(element).height ?? '';
    const value = Number.parseFloat(height);
    if (!Number.isFinite(value) || value < 0) {
        return fallback;
    }
    if (height.endsWith('px')) {
        return value;
    }
    if (height.endsWith('rem') && view) {
        const fontSize = Number.parseFloat(
            view.getComputedStyle(element.ownerDocument.documentElement).fontSize,
        );
        return value * (Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 16);
    }
    return fallback;
}

/**
 * Measures both controls before a scroll can reveal either one. Reading the computed height
 * also accounts for custom classes on projected scroll buttons.
 *
 * @param panel Open Select overlay containing the list and its controls.
 * @returns Heights in CSS pixels before the panel's opening transform.
 */
export function measureSelectScrollButtons(panel: Element): { top: number; bottom: number } {
    const up = panel.querySelector<HTMLElement>('[data-slot="select-scroll-up-button"]');
    const down = panel.querySelector<HTMLElement>('[data-slot="select-scroll-down-button"]');
    return {
        top: up ? measureSelectHeight(up, 34) : 0,
        bottom: down ? measureSelectHeight(down, 34) : 0,
    };
}

/**
 * Reserves the same space for projected and virtual options. In a short panel the controls
 * disappear so the entire list height remains available for keyboard navigation.
 *
 * @param list Scroll container that owns the active option.
 * @returns Space to leave clear at each edge in unscaled CSS pixels.
 */
export function selectScrollInsets(list: HTMLElement): { top: number; bottom: number } {
    const panel = list.closest('[data-ui-select-overlay]');
    if (!panel || panel.getAttribute('data-ui-select-scroll-controls') === 'hidden') {
        return { top: 0, bottom: 0 };
    }
    return measureSelectScrollButtons(panel);
}
