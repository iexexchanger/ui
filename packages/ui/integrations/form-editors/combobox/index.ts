import type { Provider } from '@angular/core';
import { registerPicker } from '../../../components/dynamic-form/picker-registry';
import { UiFormComboboxEditorComponent } from './combobox-editor.component';

/**
 * Install Combobox for searchable choices in the current injector.
 * Other editor families retain their existing controls.
 * @example provideUiComboboxEditor()
 */
export function provideUiComboboxEditor(): Provider {
    return registerPicker('combobox', UiFormComboboxEditorComponent);
}
