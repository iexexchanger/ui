import type { Provider } from '@angular/core';
import { UI_AMOUNT_UNIT_PICKER } from '../../../components/decimal-field/amount.tokens';
import { registerPicker } from '../../../components/dynamic-form/picker-registry';
import { UiAmountUnitSelectComponent } from './amount-unit-select.component';
import { UiFormSelectEditorComponent } from './select-editor.component';

/**
 * Install Select for single and multiple choices in Dynamic Form and for Amount Field units.
 * The nearest adaptive controls provider determines when the list opens in a drawer.
 * @example provideUiSelectEditor()
 */
export function provideUiSelectEditor(): Provider {
    return [
        registerPicker('select', UiFormSelectEditorComponent),
        { provide: UI_AMOUNT_UNIT_PICKER, useValue: UiAmountUnitSelectComponent },
    ];
}
