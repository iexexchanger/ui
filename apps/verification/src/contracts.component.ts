import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FormField, form, required } from '@angular/forms/signals';
import { CalendarDate } from '@internationalized/date';
import type { UiCalendarSelection } from '@ui/components/calendar';
import { UiTextInputComponent, UiInputDirective } from '@ui/components/input';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiSwitchComponent } from '@ui/components/switch';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import {
    UiInputOtpComponent,
    UiInputOtpGroupComponent,
    UiInputOtpSlotComponent,
} from '@ui/components/input-otp';
import {
    UiSelectComponent,
    UiSelectTriggerComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
} from '@ui/components/select';
import {
    UiComboboxComponent,
    UiComboboxInputComponent,
    UiComboboxContentComponent,
    UiComboboxListComponent,
    UiComboboxItemComponent,
} from '@ui/components/combobox';
import {
    UiDialogComponent,
    UiDialogTriggerDirective,
    UiDialogContentComponent,
    UiDialogTitleComponent,
    UiDialogCloseDirective,
} from '@ui/components/dialog';
import {
    UiPopoverComponent,
    UiPopoverTriggerDirective,
    UiPopoverContentComponent,
} from '@ui/components/popover';
import {
    UiDrawerComponent,
    UiDrawerTriggerDirective,
    UiDrawerContentComponent,
    UiDrawerTitleComponent,
    UiDrawerCloseDirective,
} from '@ui/components/drawer';
import {
    UiScrollAreaComponent,
    UiScrollAreaViewportComponent,
    UiScrollAreaScrollbarComponent,
    UiScrollAreaThumbComponent,
} from '@ui/components/scroll-area';
import { UiClipboardComponent } from '@ui/components/clipboard';
import { UiButtonComponent } from '@ui/components/button';
import { UiProgressComponent } from '@ui/components/progress';
import {
    UiFormItemComponent,
    UiFormControlDirective,
    UiFormMessageComponent,
} from '@ui/components/form';

/**
 * Exercises browser forms and stacked panels through public APIs. The test waits for the Drawer to
 * finish opening before sending a native touch gesture.
 */
@Component({
    selector: 'verification-contracts',
    imports: [
        ReactiveFormsModule,
        FormField,
        UiTextInputComponent,
        UiInputDirective,
        UiCheckboxComponent,
        UiSwitchComponent,
        UiDatePickerComponent,
        UiInputOtpComponent,
        UiInputOtpGroupComponent,
        UiInputOtpSlotComponent,
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiComboboxComponent,
        UiComboboxInputComponent,
        UiComboboxContentComponent,
        UiComboboxListComponent,
        UiComboboxItemComponent,
        UiDialogComponent,
        UiDialogTriggerDirective,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiDialogCloseDirective,
        UiPopoverComponent,
        UiPopoverTriggerDirective,
        UiPopoverContentComponent,
        UiDrawerComponent,
        UiDrawerTriggerDirective,
        UiDrawerContentComponent,
        UiDrawerTitleComponent,
        UiDrawerCloseDirective,
        UiScrollAreaComponent,
        UiScrollAreaViewportComponent,
        UiScrollAreaScrollbarComponent,
        UiScrollAreaThumbComponent,
        UiClipboardComponent,
        UiButtonComponent,
        UiProgressComponent,
        UiFormItemComponent,
        UiFormControlDirective,
        UiFormMessageComponent,
    ],
    template: `
        <main>
            <h1>Контракты компонентов</h1>
            <section aria-label="Signal Forms">
                <label for="signal-name">Имя клиента</label>
                <ui-form-item>
                    <ui-text-input id="signal-name" uiFormControl [formField]="fields.name" />
                    <ui-form-message />
                </ui-form-item>
                <button type="button" (click)="fields().reset({ name: '' })">
                    Сбросить signal форму
                </button>
                <output aria-label="Signal touched">{{ fields.name().touched() }}</output>
                <output aria-label="Signal model">{{ signalModel().name }}</output>
            </section>
            <section aria-label="Нативная отправка">
                <form [formGroup]="controls" (ngSubmit)="capture($event)">
                    <label for="native-date">Нативная дата</label>
                    <input
                        id="native-date"
                        uiInput
                        type="date"
                        value="2026-10-13"
                        name="native-date"
                        formControlName="nativeDate"
                        required
                    />
                    <ui-checkbox
                        aria-label="Согласие"
                        name="consent"
                        value="yes"
                        formControlName="consent"
                    />
                    <ui-switch
                        aria-label="Уведомления"
                        name="alerts"
                        value="yes"
                        formControlName="alerts"
                    />
                    <ui-select name="currency" formControlName="currency">
                        <ui-select-trigger aria-label="Валюта">Выбрать валюту</ui-select-trigger>
                        <ui-select-content>
                            <ui-select-item value="usd">Доллар</ui-select-item>
                            <ui-select-item value="eur">Евро</ui-select-item>
                        </ui-select-content>
                    </ui-select>
                    <ui-combobox name="country" formControlName="country">
                        <ui-combobox-input aria-label="Страна" showClear />
                        <ui-combobox-content>
                            <ui-combobox-list>
                                <ui-combobox-item value="ae" label="ОАЭ">ОАЭ</ui-combobox-item>
                                <ui-combobox-item value="ru" label="Россия">
                                    Россия
                                </ui-combobox-item>
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                    <ui-date-picker
                        name="booking"
                        aria-label="Дата бронирования"
                        formControlName="booking"
                        editable
                        clearable
                        locale="en-US"
                    />
                    <ui-input-otp
                        formControlName="otp"
                        ariaLabel="Код подтверждения"
                        [maxLength]="6"
                    >
                        <ui-input-otp-group>
                            @for (index of otpSlots; track index) {
                                <ui-input-otp-slot [index]="index" />
                            }
                        </ui-input-otp-group>
                    </ui-input-otp>
                    <ui-clipboard
                        value="12 34-56"
                        ariaLabel="Скопировать OTP"
                        copiedLabel="OTP скопирован"
                    />
                    <button type="submit">Отправить форму</button>
                    <button type="reset">Нативный сброс</button>
                </form>
                <output aria-label="FormData">{{ formData() }}</output>
                <output aria-label="OTP model">{{ controls.controls.otp.value }}</output>
                <output aria-label="Дата model">{{ bookingValue() }}</output>
                <output aria-label="Reactive touched">{{ controls.touched }}</output>
                <output aria-label="Нативная дата model">
                    {{ controls.controls.nativeDate.value }}
                </output>
            </section>
            <section aria-label="Выбор по blur">
                <ui-select [formControl]="blurCurrency">
                    <ui-select-trigger aria-label="Валюта по blur">Выбор по blur</ui-select-trigger>
                    <ui-select-content>
                        <ui-select-item value="usd">Доллар по blur</ui-select-item>
                        <ui-select-item value="eur">Евро по blur</ui-select-item>
                    </ui-select-content>
                </ui-select>
                <button type="button">Вне выбора по blur</button>
                <output aria-label="Blur value">{{ blurCurrency.value ?? 'пусто' }}</output>
                <output aria-label="Blur touched">{{ blurCurrency.touched }}</output>
            </section>
            <section aria-label="Подтверждение даты по blur">
                <ui-date-picker
                    [formControl]="blurBooking"
                    editable
                    locale="ru-RU"
                    aria-label="Дата по blur"
                />
                <button type="button">Вне даты по blur</button>
                <output aria-label="Дата по blur model">{{ blurBooking.value?.toString() }}</output>
            </section>
            <section aria-label="Наложения" class="verification-transformed">
                <ui-dialog>
                    <button uiDialogTrigger>Открыть диалог</button>
                    <ui-dialog-content [showCloseButton]="false">
                        <ui-dialog-title>Проверочный диалог</ui-dialog-title>
                        <label for="cancel-escape">Отменённый Escape</label>
                        <input
                            id="cancel-escape"
                            uiInput
                            (keydown.escape)="$event.preventDefault()"
                        />
                        <ui-popover>
                            <button uiPopoverTrigger>Вложенная панель</button>
                            <ui-popover-content aria-label="Вложенное содержимое">
                                <button type="button">Действие вложенной панели</button>
                            </ui-popover-content>
                        </ui-popover>
                        <button uiDialogClose>Закрыть диалог</button>
                    </ui-dialog-content>
                </ui-dialog>
                <ui-drawer
                    swipeDirection="down"
                    showSwipeHandle
                    [attr.data-mobile-drawer-ready]="mobileDrawerReady()"
                    (openChangeComplete)="mobileDrawerReady.set($event)"
                >
                    <button uiDrawerTrigger>Открыть мобильную панель</button>
                    <ui-drawer-content panelHeight="320px">
                        <ui-drawer-title>Мобильная панель</ui-drawer-title>
                        <div class="verification-drawer-body">
                            <button uiDrawerClose>Закрыть мобильную панель</button>
                        </div>
                    </ui-drawer-content>
                </ui-drawer>
            </section>
            <section aria-label="RTL прокрутка" dir="rtl">
                <ui-scroll-area dir="rtl" type="always" class="verification-scroll">
                    <ui-scroll-area-viewport aria-label="RTL таблица">
                        <div class="verification-wide">
                            @for (cell of cells; track cell) {
                                <div class="verification-cell">Ячейка {{ cell }}</div>
                            }
                        </div>
                    </ui-scroll-area-viewport>
                    <ui-scroll-area-scrollbar><ui-scroll-area-thumb /></ui-scroll-area-scrollbar>
                    <ui-scroll-area-scrollbar orientation="horizontal">
                        <ui-scroll-area-thumb />
                    </ui-scroll-area-scrollbar>
                </ui-scroll-area>
            </section>
            <section aria-label="Плотность и тема">
                @for (density of densities; track density) {
                    <div
                        [attr.data-ui-density]="density"
                        [attr.aria-label]="'Плотность ' + density"
                        role="group"
                    >
                        <button uiButton [attr.aria-label]="'Кнопка ' + density">Действие</button>
                        <input uiInput [attr.aria-label]="'Поле ' + density" />
                        <ui-select>
                            <ui-select-trigger [aria-label]="'Select ' + density">
                                Выбор
                            </ui-select-trigger>
                            <ui-select-content>
                                <ui-select-item value="sample">Вариант</ui-select-item>
                            </ui-select-content>
                        </ui-select>
                        <ui-combobox>
                            <ui-combobox-input [aria-label]="'Combobox ' + density" />
                            <ui-combobox-content>
                                <ui-combobox-list>
                                    <ui-combobox-item value="sample" label="Вариант">
                                        Вариант
                                    </ui-combobox-item>
                                </ui-combobox-list>
                            </ui-combobox-content>
                        </ui-combobox>
                    </div>
                }
                <div style="--input-control-height: 52px">
                    <input uiInput aria-label="Высота поля" />
                </div>
                <div style="--success: rgb(128, 0, 128)">
                    <ui-progress [value]="100" tone="success" label="Прогресс темы" />
                    <ui-clipboard
                        value="iex-ui-browser-check"
                        ariaLabel="Скопировать контрольный текст"
                        [resetDelay]="10000"
                    />
                </div>
            </section>
        </main>
    `,
    styles: [
        '.verification-transformed { transform: translateZ(0); contain: paint; overflow: hidden; }',
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContractsComponent {
    readonly signalModel = signal({ name: '' });
    readonly fields = form(this.signalModel, (path) => required(path.name));
    readonly otpSlots = [0, 1, 2, 3, 4, 5];
    readonly cells = Array.from({ length: 100 }, (_, index) => index);
    readonly densities = ['default', 'compact', 'comfortable'];
    readonly controls = new FormGroup({
        nativeDate: new FormControl('2026-10-13', { nonNullable: true }),
        consent: new FormControl(false, { nonNullable: true }),
        alerts: new FormControl(false, { nonNullable: true }),
        currency: new FormControl<string | null>(null),
        country: new FormControl<string | null>(null),
        booking: new FormControl<UiCalendarSelection>(new CalendarDate(2026, 10, 13)),
        otp: new FormControl('', { nonNullable: true }),
    });
    /**
     * Marks the end of the Drawer transition, when the controller accepts swipes.
     */
    readonly mobileDrawerReady = signal(false);
    readonly formData = signal('');
    readonly blurCurrency = new FormControl<string | null>(null, { updateOn: 'blur' });
    readonly blurBooking = new FormControl(new CalendarDate(2026, 10, 1), { updateOn: 'blur' });

    capture(event: Event): void {
        const target = event.target;
        if (target instanceof HTMLFormElement) {
            this.formData.set(JSON.stringify(Array.from(new FormData(target).entries())));
        }
    }

    bookingValue(): string {
        const value = this.controls.controls.booking.value;
        return value instanceof CalendarDate ? value.toString() : '';
    }
}
