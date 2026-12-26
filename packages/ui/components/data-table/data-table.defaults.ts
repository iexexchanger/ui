import { InjectionToken, type Provider } from '@angular/core';
import { provideFamilyDefaults } from '../../utils/family-defaults';

/**
 * Local and server-backed data tables inherit these choices.
 * Omitted fields retain their nearest ancestor value.
 */
export interface UiDataTableDefaults {
    /**
     * Set rows per page. Zero disables local pagination. Server pages require a positive integer.
     * @defaultValue 10
     */
    readonly pageSize?: number;
    /**
     * Show the search control for the table.
     * @defaultValue true
     */
    readonly searchable?: boolean;
    /**
     * Message for an empty result. An empty string suppresses the message.
     * @defaultValue No data (localized)
     */
    readonly emptyText?: string;
}

/**
 * Exposes this family’s resolved overrides for development inspection or a custom host.
 */
export const UI_DATA_TABLE_DEFAULTS = new InjectionToken<UiDataTableDefaults>(
    'UI_DATA_TABLE_DEFAULTS',
);

/**
 * Overrides only the specified settings for one injector. Register once per scope.
 * Explicit component inputs take precedence and retain their original public types.
 * @param defaults Family settings for an application, route or component subtree.
 * @param origin Name in the development inspector. Defaults to 'local provider'.
 * @example provideUiDataTableDefaults({ pageSize: 25, searchable: false })
 */
export function provideUiDataTableDefaults(
    defaults: UiDataTableDefaults,
    origin?: string,
): Provider {
    return provideFamilyDefaults(UI_DATA_TABLE_DEFAULTS, defaults, origin);
}
