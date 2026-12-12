import { InjectionToken } from '@angular/core';
import type { UiTabsComponent } from './tabs.component';
import type { UiTabsValue } from './tabs.types';

/**
 * Minimal trigger contract that exposes reactive values and the native element to the root.
 * Querying by token preserves `@for` order and avoids circular component imports.
 */
export interface UiTabsTriggerContext {
    readonly tabs: UiTabsComponent;
    readonly element: HTMLElement;
    readonly initialized: () => boolean;
    readonly value: () => Exclude<UiTabsValue, null>;
    readonly id: () => string;
    readonly isDisabled: () => boolean;
    readonly activateOnFocus: () => boolean;
    readonly loopFocus: () => boolean;
}

/**
 * Panel contract for bidirectional ARIA associations with the matching trigger.
 */
export interface UiTabsPanelContext {
    readonly tabs: UiTabsComponent;
    readonly element: HTMLElement;
    readonly initialized: () => boolean;
    readonly value: () => Exclude<UiTabsValue, null>;
    readonly id: () => string;
}

export const UI_TABS_TRIGGER = new InjectionToken<UiTabsTriggerContext>('UI_TABS_TRIGGER');
export const UI_TABS_PANEL = new InjectionToken<UiTabsPanelContext>('UI_TABS_PANEL');
