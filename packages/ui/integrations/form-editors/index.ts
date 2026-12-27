import type { Provider } from '@angular/core';
import { UI_AMOUNT_UNIT_PICKER } from '../../components/decimal-field/amount.tokens';
import { registerPicker } from '../../components/dynamic-form/picker-registry';
import { provideUiComboboxEditor } from './combobox';
import { provideUiDateEditor } from './date';
import { provideUiSelectEditor } from './select';

/**
 * Choose which families replace native controls in this injector.
 * Each family is enabled by default, including all its selection modes.
 */
export interface UiFormEditorOptions {
    /**
     * Use Select for single and multiple choices and Amount Field units.
     * @defaultValue true
     */
    readonly select?: boolean;
    /**
     * Use Combobox for searchable single choices.
     * @defaultValue true
     */
    readonly combobox?: boolean;
    /**
     * Use Date Picker for single dates and date ranges.
     * @defaultValue true
     */
    readonly date?: boolean;
}

/**
 * Install adaptive pickers for Dynamic Form and Amount Field. Set a family to false to restore its
 * native controls, even under an inherited provider. Import a single family directly
 * when other editor bundles should stay out of the application.
 * @param options Families to enable or restore to native controls. Omitted families are enabled.
 * @example provideUiFormEditors({ date: false })
 */
export function provideUiFormEditors(options: UiFormEditorOptions = {}): Provider {
    return [
        options.select === false
            ? [registerPicker('select', null), { provide: UI_AMOUNT_UNIT_PICKER, useValue: null }]
            : provideUiSelectEditor(),
        options.combobox === false ? registerPicker('combobox', null) : provideUiComboboxEditor(),
        options.date === false ? registerPicker('date', null) : provideUiDateEditor(),
    ];
}
