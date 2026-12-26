import { InjectionToken, type Provider } from '@angular/core';
import { provideFamilyDefaults } from '../../utils/family-defaults';
import type { UiTableDensity } from './table.types';

/**
 * Native tables and the default row density of data tables inherit these choices.
 * Omitted fields retain their nearest ancestor value.
 */
export interface UiTableDefaults {
    /**
     * Set row spacing for tables and data tables.
     * @defaultValue default
     */
    readonly density?: UiTableDensity;
    /**
     * Keep the header visible when the table scrolls.
     * @defaultValue false
     */
    readonly stickyHeader?: boolean;
}

/**
 * Exposes this family’s resolved overrides for development inspection or a custom host.
 */
export const UI_TABLE_DEFAULTS = new InjectionToken<UiTableDefaults>('UI_TABLE_DEFAULTS');

/**
 * Overrides only the specified settings for one injector. Register once per scope.
 * Explicit component inputs take precedence and retain their original public types.
 * @param defaults Family settings for an application, route or component subtree.
 * @param origin Name in the development inspector. Defaults to 'local provider'.
 * @example provideUiTableDefaults({ density: 'compact', stickyHeader: true })
 */
export function provideUiTableDefaults(defaults: UiTableDefaults, origin?: string): Provider {
    return provideFamilyDefaults(UI_TABLE_DEFAULTS, defaults, origin);
}
