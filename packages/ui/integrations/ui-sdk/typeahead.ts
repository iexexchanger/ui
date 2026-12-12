import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';
import { createTypeahead } from '@ui-sdk/core';
import { UI_TYPEAHEAD_FACTORY } from '../../utils/typeahead';

/**
 * Enables SDK typeahead in the current injection scope. Register it on a lazy route to keep
 * built-in search elsewhere.
 * @returns A factory provider that gives each Select its own typeahead instance.
 */
export function provideUiSdkTypeahead(): EnvironmentProviders {
    return makeEnvironmentProviders([{ provide: UI_TYPEAHEAD_FACTORY, useValue: createTypeahead }]);
}
