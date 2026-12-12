import { InjectionToken } from '@angular/core';
import type { Signal } from '@angular/core';
import type { UiRadioGroupComponent } from './radio-group.component';

/**
 * Internal item contract for the group's live query. Read values and states reactively. The
 * component instance supplies a stable identity even when its public ID changes.
 */
export interface UiRadioGroupItemContext {
    readonly group: UiRadioGroupComponent;
    readonly initialized: Signal<boolean>;
    readonly value: Signal<string>;
    readonly isDisabled: Signal<boolean>;
    readonly isReadOnly: Signal<boolean>;
    readonly getInput: () => HTMLInputElement | undefined;
}

/**
 * Decouples the group query from the item implementation to avoid a circular runtime import.
 */
export const UI_RADIO_GROUP_ITEM = new InjectionToken<UiRadioGroupItemContext>('UI_RADIO_GROUP_ITEM');
