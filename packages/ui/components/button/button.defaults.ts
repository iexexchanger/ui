import { InjectionToken, type Provider } from '@angular/core';
import { provideFamilyDefaults } from '../../utils/family-defaults';
import type { UiButtonSize, UiButtonVariant } from './button.types';

/**
 * Button links, native actions and keyboard-enabled custom buttons inherit these choices.
 * Omitted fields retain their nearest ancestor value.
 */
export interface UiButtonDefaults {
    /**
     * Set the height or use an icon size for square buttons.
     * @defaultValue default
     */
    readonly size?: UiButtonSize;
    /**
     * Choose the button style for actions and links.
     * @defaultValue default
     */
    readonly variant?: UiButtonVariant;
    /**
     * Keep disabled controls reachable by keyboard without enabling activation.
     * @defaultValue false
     */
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
 * @param origin Name in the development inspector. Defaults to 'local provider'.
 * @example provideUiButtonDefaults({ size: 'sm', variant: 'outline' })
 */
export function provideUiButtonDefaults(defaults: UiButtonDefaults, origin?: string): Provider {
    return provideFamilyDefaults(UI_BUTTON_DEFAULTS, defaults, origin);
}
