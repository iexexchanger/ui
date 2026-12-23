import { InjectionToken, type Provider } from '@angular/core';
import { provideFamilyDefaults } from '../../utils/family-defaults';
import type { UiButtonSize, UiButtonVariant } from './button.types';

/**
 * Button links, native actions and keyboard-enabled custom buttons inherit these choices.
 * Omitted fields retain their nearest ancestor value.
 */
export interface UiButtonDefaults {
    readonly size?: UiButtonSize;
    readonly variant?: UiButtonVariant;
    readonly focusableWhenDisabled?: boolean;
}

/**
 * Exposes this family’s resolved overrides for development inspection or a custom host.
 */
export const UI_BUTTON_DEFAULTS = new InjectionToken<UiButtonDefaults>('UI_BUTTON_DEFAULTS');

/**
 * Overrides only the specified settings for one injector. Register once per scope.
 * Explicit component inputs take precedence and retain their original public types.
 * @param defaults Family settings for an application, route or component subtree.
 * @param origin Optional name displayed by the development inspector.
 */
export function provideUiButtonDefaults(defaults: UiButtonDefaults, origin?: string): Provider {
    return provideFamilyDefaults(UI_BUTTON_DEFAULTS, defaults, origin);
}
