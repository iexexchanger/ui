import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { CalendarDate } from '@internationalized/date';
import { UiCalendarComponent } from '@ui/components/calendar';
import type { UiCalendarSelection } from '@ui/components/calendar';
import { UiRangeCalendarComponent } from '@ui/components/range-calendar';
import type { UiRangeCalendarRange } from '@ui/components/range-calendar';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiSwitchComponent } from '@ui/components/switch';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import { UiPasswordInputComponent } from '@ui/components/password-input';
import { UiInputOtpComponent } from '@ui/components/input-otp';
import { UiRatingComponent } from '@ui/components/rating';
import {
    UiQuestionnaireComponent,
    UiQuestionnaireItemDirective,
    UiQuestionnaireInputDirective,
} from '@ui/components/questionnaire';
import type { UiQuestionnaireAnswers } from '@ui/components/questionnaire';
import {
    UiSelectComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectValue,
} from '@ui/components/select';
import {
    UiComboboxComponent,
    UiComboboxInputComponent,
    type UiComboboxValue,
} from '@ui/components/combobox';

/**
 * Cancels a browser reset on an ancestor after the controls handle it. Snapshots of the public
 * models and FormData catch lost values and DOM mismatches after an uncanceled reset.
 */
@Component({
    selector: 'verification-native-reset',
    imports: [
        ReactiveFormsModule,
        FormField,
        UiCalendarComponent,
        UiRangeCalendarComponent,
        UiDatePickerComponent,
        UiCheckboxComponent,
        UiSwitchComponent,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
        UiPasswordInputComponent,
        UiInputOtpComponent,
        UiRatingComponent,
        UiQuestionnaireComponent,
        UiQuestionnaireItemDirective,
        UiQuestionnaireInputDirective,
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiComboboxComponent,
        UiComboboxInputComponent,
    ],
    template: `
        <main (reset)="cancelReset() ? $event.preventDefault() : null">
            <h1>Нативный сброс компонентов</h1>
            <button type="button" (click)="fillValues()">Изменить все значения</button>
            <label>
                <input
                    type="checkbox"
                    [checked]="cancelReset()"
                    (change)="cancelReset.set(!cancelReset())"
                />
                Отменять сброс на предке
            </label>
            <form id="native-reset-controls">
                <ui-checkbox name="checkbox" [(checked)]="checked" aria-label="Флажок" />
                <ui-switch name="switch" [(checked)]="switched" aria-label="Переключатель" />
                <ui-radio-group name="radio" [(value)]="radio" aria-label="Вариант">
                    <ui-radio-group-item value="first">Первый</ui-radio-group-item>
                    <ui-radio-group-item value="second">Второй</ui-radio-group-item>
                </ui-radio-group>
                <ui-password-input name="password" [(value)]="password" aria-label="Пароль" />
                <ui-input-otp name="otp" [(value)]="otp" ariaLabel="Код" />
                <ui-rating name="rating" [(value)]="rating" ariaLabel="Оценка" />
                <ui-date-picker name="date" [(value)]="date" aria-label="Дата" editable />
                <ui-calendar name="calendar" [(value)]="calendar" defaultMonth="2026-10-01" />
                <ui-range-calendar name="range" [(value)]="range" [defaultMonth]="initialDate" />
                <ui-select
                    name="selection"
                    defaultValue="first"
                    [(value)]="selection"
                    [items]="resetOptions"
                >
                    <ui-select-trigger aria-label="Переносимый Select">
                        <ui-select-value />
                    </ui-select-trigger>
                </ui-select>
                <ui-combobox name="combo" [(value)]="combo" [items]="resetOptions">
                    <ui-combobox-input aria-label="Переносимый Combobox" />
                </ui-combobox>
                <button type="reset">Сбросить контролы</button>
            </form>
            <form id="native-reset-questionnaire" uiQuestionnaire [(value)]="answers">
                <fieldset uiQuestionnaireItem name="answer">
                    <legend>Ответ анкеты</legend>
                    <input uiQuestionnaireInput aria-label="Ответ" />
                </fieldset>
                <button type="reset">Сбросить анкету</button>
            </form>
            <form id="native-reset-angular-forms">
                <ui-password-input
                    name="cvaPassword"
                    [formControl]="cvaPassword"
                    aria-label="Пароль CVA"
                />
                <ui-input-otp name="cvaOtp" [formControl]="cvaOtp" ariaLabel="Код CVA" />
                <ui-date-picker
                    name="cvaDate"
                    [formControl]="cvaDate"
                    editable
                    aria-label="Дата CVA"
                />
                <ui-rating name="cvaRating" [formControl]="cvaRating" ariaLabel="Оценка CVA" />
                <ui-password-input [formField]="fields.password" aria-label="Пароль Signal Forms" />
                <button type="reset">Сбросить Angular Forms</button>
            </form>
            <output data-testid="native-reset-state">{{ snapshot() }}</output>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NativeResetComponent {
    readonly initialDate = new CalendarDate(2026, 10, 1);
    readonly cancelReset = signal(false);
    readonly checked = signal(false);
    readonly switched = signal(false);
    readonly radio = signal('first');
    readonly password = signal('initial-password');
    readonly otp = signal('123456');
    readonly rating = signal(1);
    readonly selection = signal<UiSelectValue>('first');
    readonly combo = signal<UiComboboxValue>('first');
    readonly resetOptions: readonly { readonly value: string; readonly label: string }[] = [
        { value: 'first', label: 'Первый' },
        { value: 'second', label: 'Второй' },
    ];
    readonly date = signal<UiCalendarSelection>(this.initialDate);
    readonly calendar = signal<UiCalendarSelection>(this.initialDate);
    readonly range = signal<UiRangeCalendarRange | null>({
        start: this.initialDate,
        end: this.initialDate.add({ days: 1 }),
    });
    readonly answers = signal<UiQuestionnaireAnswers>({
        answer: { choices: [], input: 'Исходный ответ', inputSelected: true, skipped: false },
    });
    readonly cvaPassword = new FormControl('initial-password', { nonNullable: true });
    readonly cvaOtp = new FormControl('123456', { nonNullable: true });
    readonly cvaDate = new FormControl<UiCalendarSelection>(this.initialDate);
    readonly cvaRating = new FormControl(1, { nonNullable: true });
    readonly signalData = signal({ password: 'initial-password' });
    readonly fields = form(this.signalData);
    readonly snapshot = computed(() =>
        JSON.stringify({
            checked: this.checked(),
            switched: this.switched(),
            radio: this.radio(),
            password: this.password(),
            otp: this.otp(),
            rating: this.rating(),
            selection: this.selection(),
            combo: this.combo(),
            date: this.date(),
            calendar: this.calendar(),
            range: this.range(),
            answers: this.answers(),
        }),
    );

    /**
     * Updates public models after the components capture their initial state. The next reset must
     * preserve every update or restore every default.
     */
    protected fillValues(): void {
        this.checked.set(true);
        this.switched.set(true);
        this.radio.set('second');
        this.password.set('changed-password');
        this.otp.set('654321');
        this.rating.set(4);
        this.selection.set('second');
        this.combo.set('second');
        this.date.set(this.initialDate.add({ days: 10 }));
        this.calendar.set(this.initialDate.add({ days: 10 }));
        this.range.set({
            start: this.initialDate.add({ days: 10 }),
            end: this.initialDate.add({ days: 12 }),
        });
        this.cvaPassword.setValue('changed-password');
        this.cvaOtp.setValue('654321');
        this.cvaDate.setValue(this.initialDate.add({ days: 10 }));
        this.cvaRating.setValue(4);
        this.signalData.set({ password: 'changed-password' });
        this.answers.set({
            answer: { choices: [], input: 'Изменённый ответ', inputSelected: true, skipped: false },
        });
    }
}
