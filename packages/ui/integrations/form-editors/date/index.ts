import type { Provider } from '@angular/core';
import { registerPicker } from '../../../components/dynamic-form/picker-registry';
import { UiFormDateEditorComponent } from './date-editor.component';

/**
 * Install Date Picker for single dates and ranges in the current injector.
 * Other editor families retain their existing controls.
 * @example provideUiDateEditor()
 */
export function provideUiDateEditor(): Provider {
    return registerPicker('date', UiFormDateEditorComponent);
}
