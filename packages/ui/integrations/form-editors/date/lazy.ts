import type { Provider } from '@angular/core';
import { registerDeferredPicker } from '../../../components/dynamic-form/deferred-picker.component';
import type { UiPickerLoader } from '../../../components/dynamic-form/picker';

/**
 * Keep the adapter and its dependencies outside the initial import graph.
 */
async function loadDateEditor(): ReturnType<UiPickerLoader> {
    return (await import('./date-editor.component')).UiFormDateEditorComponent;
}

/**
 * Defer Date Picker for both single dates and date ranges until the user activates a row.
 * A failed import leaves the native editor available while the user retries.
 * @param load Trusted adapter loader. By default the installed module is imported on demand.
 * @example provideUiLazyDateEditor()
 */
export function provideUiLazyDateEditor(load: UiPickerLoader = loadDateEditor): Provider {
    return registerDeferredPicker('date', load);
}
