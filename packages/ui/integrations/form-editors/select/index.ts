import type { Provider } from '@angular/core';
import { registerPicker } from '../../../components/dynamic-form/picker-registry';
import { UiFormSelectEditorComponent } from './select-editor.component';

/**
 * Install Select for single and multiple choices in the current injector.
 * Other editor families retain their existing controls.
 * @example provideUiSelectEditor()
 */
export function provideUiSelectEditor(): Provider {
    return registerPicker('select', UiFormSelectEditorComponent);
}
