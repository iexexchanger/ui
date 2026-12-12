import type { EnvironmentProviders } from '@angular/core';
import { provideUiSdkTypeahead } from './typeahead';

/**
 * Registers keyboard typeahead through the integration entry point. Text matching and resizing
 * work without providers.
 * @returns Providers for an application or a single route.
 */
export function provideUiSdk(): EnvironmentProviders {
    return provideUiSdkTypeahead();
}
