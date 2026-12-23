import { InjectionToken, type Provider } from '@angular/core';
import { provideFamilyDefaults } from '../../utils/family-defaults';

/**
 * Local and server-backed data tables inherit these choices.
 * Omitted fields retain their nearest ancestor value.
 */
export interface UiDataTableDefaults {
    /** Zero disables local pagination. Server pages require a positive integer. */
    readonly pageSize?: number;
    readonly searchable?: boolean;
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
 * @param origin Optional name displayed by the development inspector.
 */
export function provideUiDataTableDefaults(
    defaults: UiDataTableDefaults,
    origin?: string,
): Provider {
    return provideFamilyDefaults(UI_DATA_TABLE_DEFAULTS, defaults, origin);
}
