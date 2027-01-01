import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { CalendarDate } from '@internationalized/date';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
    UiComboboxTriggerComponent,
    type UiComboboxValue,
} from '@ui/components/combobox';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import { UiCalendarComponent, type UiCalendarSelection } from '@ui/components/calendar';
import { UiInputOtpComponent } from '@ui/components/input-otp';
import { UiPasswordInputComponent } from '@ui/components/password-input';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import { UiRangeCalendarComponent, type UiRangeCalendarRange } from '@ui/components/range-calendar';
import { UiSwitchComponent } from '@ui/components/switch';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectValue,
} from '@ui/components/select';

/**
 * Compiles Signal Forms and exercises native submission and field portals. Measures Date Picker
 * layout in a narrow container with production CSS, using only public UI APIs and native forms.
 * Write to the output element directly because native reset can replace its text node.
 */
@Component({
    imports: [
        FormField,
        UiCheckboxComponent,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
        UiComboboxTriggerComponent,
        UiDatePickerComponent,
        UiCalendarComponent,
        UiInputOtpComponent,
        UiPasswordInputComponent,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
        UiRangeCalendarComponent,
        UiSwitchComponent,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <main class="space-y-8 p-6">
            <h1>Контракты составных полей</h1>
            <section data-date-card class="max-w-full rounded-xl border p-4" style="width: 342px">
                <h2>Очистка выбранной даты</h2>
                <ui-date-picker
                    data-clearable-date
                    clearable
                    locale="en-US"
                    [(value)]="clearableDate"
                    aria-label="Дата с очисткой"
                />
                <output data-cleared-date>{{ clearableDate() ? 'selected' : 'empty' }}</output>
            </section>

            <section>
                <h2>Блокировка родительской формы</h2>
                <button type="button" (click)="blocked.set(!blocked())">
                    Переключить блокировку
                </button>
                <fieldset data-fieldset-fields [disabled]="blocked()" class="max-w-sm space-y-4">
                    <ui-select virtualScroll [items]="fieldsetOptions" [(value)]="selectValue">
                        <ui-select-trigger aria-label="Портал Select">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content [alignItemWithTrigger]="false" />
                    </ui-select>
                    <ui-combobox [(value)]="comboValue">
                        <ui-combobox-trigger aria-label="Портал выбора" />
                        <ui-combobox-content>
                            <ui-combobox-list>
                                <ui-combobox-item value="a" label="Первый">Первый</ui-combobox-item>
                                <ui-combobox-item value="b" label="Второй">Второй</ui-combobox-item>
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                    <ui-date-picker [(value)]="fieldsetDate" aria-label="Портал даты" />
                </fieldset>
                <output data-fieldset-combo>{{ comboValue() }}</output>
                <output data-fieldset-select>{{ selectValue() }}</output>
                <output data-fieldset-date>{{ fieldsetDate()?.toString() }}</output>
                <fieldset disabled data-legend-fields class="mt-4 max-w-sm">
                    <legend class="w-full">
                        <ui-select virtualScroll [items]="fieldsetOptions" [(value)]="legendValue">
                            <ui-select-trigger aria-label="Select первого legend">
                                <ui-select-value />
                            </ui-select-trigger>
                            <ui-select-content [alignItemWithTrigger]="false" />
                        </ui-select>
                    </legend>
                </fieldset>
                <output data-legend-value>{{ legendValue() }}</output>
            </section>

            <form data-signal-native-form (submit)="serialize($event)" class="max-w-xl space-y-4">
                <h2>Signal Forms и FormData</h2>
                <ui-combobox [formField]="fields.combo" [items]="options">
                    <ui-combobox-input aria-label="Signal Combo" />
                </ui-combobox>
                <ui-input-otp [formField]="fields.otp" aria-label="Signal OTP" />
                <ui-password-input [formField]="fields.password" aria-label="Signal Password" />
                <ui-checkbox [formField]="fields.checkbox" aria-label="Signal Checkbox" />
                <ui-switch [formField]="fields.switch" aria-label="Signal Switch" />
                <ui-radio-group [formField]="fields.radio" aria-label="Signal Radio">
                    <ui-radio-group-item value="a" aria-label="Радио A" />
                    <ui-radio-group-item value="b" aria-label="Радио B" />
                </ui-radio-group>
                <ui-date-picker [formField]="fields.date" aria-label="Signal Date" />
                <ui-calendar [formField]="fields.calendar" aria-label="Signal Calendar" />
                <ui-range-calendar [formField]="fields.range" aria-label="Signal Range" />
                <button type="submit">Сериализовать поля</button>
                <output data-native-entries [textContent]="serialized()"></output>
            </form>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormsFixesComponent {
    protected readonly clearableDate = signal<UiCalendarSelection>(new CalendarDate(2026, 9, 9));
    protected readonly blocked = signal(false);
    protected readonly comboValue = signal<UiComboboxValue>('a');
    protected readonly selectValue = signal<UiSelectValue>('a');
    protected readonly legendValue = signal<UiSelectValue>('a');
    protected readonly fieldsetOptions = [
        { value: 'a', label: 'Первый Select' },
        { value: 'b', label: 'Второй Select' },
    ];
    protected readonly fieldsetDate = signal<UiCalendarSelection>(new CalendarDate(2026, 10, 12));
    protected readonly options = [{ value: 'a', label: 'Первый' }];
    protected readonly data = signal<{
        combo: UiComboboxValue;
        otp: string;
        password: string;
        checkbox: boolean;
        switch: boolean;
        radio: string | null;
        date: UiCalendarSelection;
        calendar: UiCalendarSelection;
        range: UiRangeCalendarRange | null;
    }>({
        combo: 'a',
        otp: '123456',
        password: 'secret',
        checkbox: true,
        switch: true,
        radio: 'b',
        date: new CalendarDate(2026, 10, 12),
        calendar: new CalendarDate(2026, 10, 12),
        range: { start: new CalendarDate(2026, 10, 12), end: new CalendarDate(2026, 10, 14) },
    });
    protected readonly fields = form(this.data, { name: 'native' });
    protected readonly serialized = signal('');

    /**
     * Exposes the native form payload without accessing internal controls.
     *
     * @param event The form submission triggered by the user.
     */
    protected serialize(event: Event): void {
        event.preventDefault();
        if (event.target instanceof HTMLFormElement) {
            this.serialized.set(JSON.stringify([...new FormData(event.target)]));
        }
    }
}
