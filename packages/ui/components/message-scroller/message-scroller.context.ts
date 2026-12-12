import { DestroyRef, assertInInjectionContext, inject, type Signal } from '@angular/core';
import { UiMessageScrollerController } from './message-scroller-controller.service';
import type {
    UiMessageScrollerApi,
    UiMessageScrollerScrollable,
    UiMessageScrollerVisibility,
} from './message-scroller.types';

/**
 * Returns commands from the nearest provider in Angular's injection context. Use in a component
 * field to build custom navigation.
 */
export function injectUiMessageScroller(): UiMessageScrollerApi {
    assertInInjectionContext(injectUiMessageScroller);
    return inject(UiMessageScrollerController);
}

/**
 * Returns only the available directions signal. Subscribing neither enables visible ID calculations
 * nor rerenders individual messages.
 */
export function injectUiMessageScrollerScrollable(): Signal<UiMessageScrollerScrollable> {
    assertInInjectionContext(injectUiMessageScrollerScrollable);
    return inject(UiMessageScrollerController).scrollable;
}

/**
 * Tracks visible messages for the consumer's lifetime. Without this helper the list skips
 * `visibleMessageIds` calculations while scrolling.
 */
export function injectUiMessageScrollerVisibility(): Signal<UiMessageScrollerVisibility> {
    assertInInjectionContext(injectUiMessageScrollerVisibility);
    const controller = inject(UiMessageScrollerController);
    inject(DestroyRef).onDestroy(controller.observeVisibility());
    return controller.visibility;
}
