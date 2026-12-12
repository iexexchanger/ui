import { InjectionToken } from '@angular/core';
import type { Signal } from '@angular/core';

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
