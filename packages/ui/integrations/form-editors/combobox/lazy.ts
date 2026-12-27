import type { Provider } from '@angular/core';
import { registerDeferredPicker } from '../../../components/dynamic-form/deferred-picker.component';
import type { UiPickerLoader } from '../../../components/dynamic-form/picker';

/**
 * Keep the adapter and its dependencies outside the initial import graph.
 */
async function loadComboboxEditor(): ReturnType<UiPickerLoader> {
    return (await import('./combobox-editor.component')).UiFormComboboxEditorComponent;
}

/**
 * Defer Combobox for searchable single choices until the user activates a row.
 * A failed import leaves the native editor available while the user retries.
 * @param load Trusted adapter loader. By default the installed module is imported on demand.
 * @example provideUiLazyComboboxEditor()
 */
export function provideUiLazyComboboxEditor(load: UiPickerLoader = loadComboboxEditor): Provider {
    return registerDeferredPicker('combobox', load);
}
