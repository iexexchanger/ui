import type { Provider } from '@angular/core';
import { registerDeferredPicker } from '../../../components/dynamic-form/deferred-picker.component';
import type { UiPickerLoader } from '../../../components/dynamic-form/picker';

/**
 * Keep the adapter and its dependencies outside the initial import graph.
 */
async function loadSelectEditor(): ReturnType<UiPickerLoader> {
    return (await import('./select-editor.component')).UiFormSelectEditorComponent;
}

/**
 * Defer Select for both single and multiple choices until the user activates a row.
 * A failed import leaves the native editor available while the user retries.
 * @param load Trusted adapter loader. By default the installed module is imported on demand.
 * @example provideUiLazySelectEditor()
 */
export function provideUiLazySelectEditor(load: UiPickerLoader = loadSelectEditor): Provider {
    return registerDeferredPicker('select', load);
}
