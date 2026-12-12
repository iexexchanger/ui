import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiCascadeSelectComponent } from '@ui/components/cascade-select';
import type { UiCascadeSelectItem } from '@ui/components/cascade-select';
import { UiTextInputComponent } from '@ui/components/input';
import { UiTextareaDirective } from '@ui/components/textarea';
import {
    UiFormItemComponent,
    UiFormControlDirective,
    UiFormLabelDirective,
    UiFormDescriptionComponent,
} from '@ui/components/form';
import {
    UiStepperComponent,
    UiStepperItemComponent,
    UiStepperTriggerComponent,
} from '@ui/components/stepper';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import {
    UiHoverCardComponent,
    UiHoverCardTriggerDirective,
    UiHoverCardContentComponent,
} from '@ui/components/hover-card';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import {
    UiSelectComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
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
    UiDrawerComponent,
    UiDrawerContentComponent,
    UiDrawerTitleComponent,
} from '@ui/components/drawer';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';

/**
 * Covers regressions that require browser layout or native DOM behavior. Separate forms and
 * sections use public APIs and start with the same values on the server and in the browser.
 */
@Component({
    selector: 'verification-regressions',
    imports: [
        ReactiveFormsModule,
        FormField,
        UiCascadeSelectComponent,
        UiTextInputComponent,
        UiTextareaDirective,
        UiFormItemComponent,
        UiFormControlDirective,
        UiFormLabelDirective,
        UiFormDescriptionComponent,
        UiStepperComponent,
        UiStepperItemComponent,
        UiStepperTriggerComponent,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
        UiHoverCardComponent,
        UiHoverCardTriggerDirective,
        UiHoverCardContentComponent,
        UiDatePickerComponent,
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiComboboxComponent,
        UiComboboxInputComponent,
        UiComboboxContentComponent,
        UiComboboxListComponent,
        UiComboboxItemComponent,
        UiDrawerComponent,
        UiDrawerContentComponent,
        UiDrawerTitleComponent,
        UiToasterComponent,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
    ],
    template: `
        <main>
            <h1>Регрессии UI</h1>
            <section>
                <h2>Панель вне обрезающей карточки</h2>
                <div id="cascade-clip" style="overflow:hidden;height:100px;width:300px">
                    <ui-cascade-select title="Выбор страны" [items]="cascadeItems" />
                </div>
            </section>
            <section>
                <h2>Мобильный выбор по высоте содержимого</h2>
                <div id="cascade-mobile-size">
                    <ui-cascade-select mobileDrawer title="Мобильный выбор страны" [items]="mobileCascadeItems" />
                </div>
            </section>
            <section>
                <h2>Компактный поиск без автофокуса</h2>
                <div id="select-manual-search" style="--input-container-height:3.25rem">
                    <ui-select searchable value="email">
                        <ui-select-trigger aria-label="Способ связи без автофокуса">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content searchSize="sm" [searchAutoFocus]="false">
                            <ui-select-item value="email">Email</ui-select-item>
                            <ui-select-item value="telegram">Telegram</ui-select-item>
                        </ui-select-content>
                    </ui-select>
                </div>
            </section>
            <section>
                <h2>Прокручиваемый якорь</h2>
                <div id="anchor-scroll" style="overflow:auto;height:180px;width:300px">
                    <div style="height:80px"></div>
                    <ui-hover-card [openDelay]="0">
                        <button uiHoverCardTrigger>Прокручиваемый якорь</button>
                        <ui-hover-card-content>Связанная панель</ui-hover-card-content>
                    </ui-hover-card>
                    <div style="height:500px"></div>
                </div>
            </section>
            <section>
                <h2>Нативные ограничения</h2>
                <form id="constraints-form" ngNativeValidate>
                    <ui-form-item>
                        <input
                            uiFormControl
                            name="required"
                            aria-label="Обязательное поле"
                            [disabled]="nativeDisabled()"
                            [required]="true"
                        />
                    </ui-form-item>
                </form>
                <button type="button" (click)="nativeDisabled.set(false)">
                    Разблокировать поле
                </button>
            </section>
            <section (reset)="onNativeReset($event)">
                <h2>Сброс нативной формы</h2>
                <form id="reset-form" ngNativeValidate>
                    <ui-text-input
                        name="text"
                        aria-label="Сбрасываемый текст"
                        [(value)]="text"
                        clearable
                    />
                    <ui-select
                        name="selection"
                        required
                        [formControl]="selection"
                        [items]="choices"
                    >
                        <ui-select-trigger aria-label="Сбрасываемый Select">
                            <ui-select-value />
                        </ui-select-trigger>
                    </ui-select>
                    <ui-combobox
                        name="combination"
                        required
                        [formControl]="combination"
                        [items]="choices"
                    >
                        <ui-combobox-input aria-label="Сбрасываемый Combobox" />
                    </ui-combobox>
                    <button type="reset">Сбросить поля</button>
                </form>
                <form id="cancel-reset-form" ngNativeValidate>
                    <ui-text-input
                        name="text"
                        aria-label="Отменяемый текст"
                        value="Исходный текст"
                    />
                    <ui-select name="selection" defaultValue="a" [items]="choices">
                        <ui-select-trigger aria-label="Отменяемый Select">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content>
                            @for (choice of choices; track choice.value) {
                                <ui-select-item [value]="choice.value">
                                    {{ choice.label }}
                                </ui-select-item>
                            }
                        </ui-select-content>
                    </ui-select>
                    <ui-combobox name="combination" defaultValue="a" [items]="choices">
                        <ui-combobox-input aria-label="Отменяемый Combobox" />
                        <ui-combobox-content>
                            <ui-combobox-list>
                                @for (choice of choices; track choice.value) {
                                    <ui-combobox-item [value]="choice.value">
                                        {{ choice.label }}
                                    </ui-combobox-item>
                                }
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                    <button type="reset">Сбросить автономные поля</button>
                </form>
                <button type="button" (click)="cancelReset.set(true)">Запретить сброс</button>
                <output id="text-model">{{ text() }}</output>
            </section>
            <section>
                <h2>Автоматическая высота</h2>
                <textarea
                    id="signal-textarea"
                    uiTextarea
                    autosize
                    aria-label="Signal textarea"
                    [formField]="fields.note"
                ></textarea>
                <form id="textarea-form" ngNativeValidate>
                    <textarea
                        id="silent-textarea"
                        uiTextarea
                        autosize
                        [formControl]="note"
                        aria-label="Reactive textarea"
                    ></textarea>
                    <button type="reset">Сбросить высоту</button>
                </form>
                <button type="button" (click)="setSilentText()">Изменить без событий</button>
                <form id="plain-textarea-form" ngNativeValidate>
                    <textarea uiTextarea autosize aria-label="Нативная Textarea"></textarea>
                    <button type="reset">Сбросить нативную Textarea</button>
                </form>
            </section>
            <section>
                <h2>Шаг времени</h2>
                <form id="time-form" ngNativeValidate>
                    <ui-date-picker
                        showTime
                        timeName="time"
                        [(time)]="timeValue"
                        [timeStep]="timeStep()"
                        aria-label="Время с шагом"
                    />
                </form>
                <button type="button" (click)="setTimePrecisionCase()">
                    Проверить миллисекунды
                </button>
            </section>
            <section>
                <h2>Скрытые radio</h2>
                <ui-radio-group aria-label="Видимость вариантов" [(value)]="radio">
                    <ui-radio-group-item value="a" aria-label="Вариант A">A</ui-radio-group-item>
                    <ui-radio-group-item value="b" aria-label="Скрытый B" style="display:none">
                        B
                    </ui-radio-group-item>
                    <ui-radio-group-item value="c" aria-label="Вариант C">C</ui-radio-group-item>
                </ui-radio-group>
                <output id="radio-model">{{ radio() }}</output>
            </section>
            <section>
                <h2>Динамическая структура шагов</h2>
                <ui-stepper id="dynamic-stepper" [linear]="false" [(value)]="stepperValue">
                    @for (entry of stepperEntries(); track entry.id) {
                        <ui-stepper-item [step]="entry.step">
                            <ui-stepper-trigger>{{ entry.id }}</ui-stepper-trigger>
                        </ui-stepper-item>
                    }
                </ui-stepper>
                <button type="button" (click)="insertStepperEntry()">Вставить шаг</button>
                <output id="stepper-value">{{ stepperValue() }}</output>
            </section>
            <section>
                <h2>Динамические описания группы</h2>
                <span id="radio-own-help">Собственная подсказка</span>
                <span id="radio-next-help">Обновлённая подсказка</span>
                <ui-form-item>
                    <label uiFormLabel>Описанный тариф</label>
                    <ui-radio-group uiFormControl [aria-describedby]="groupDescription()" value="a">
                        <ui-radio-group-item value="a">Тариф A</ui-radio-group-item>
                    </ui-radio-group>
                    <ui-form-description id="radio-form-help">Подсказка формы</ui-form-description>
                </ui-form-item>
                <button type="button" (click)="groupDescription.set('radio-next-help')">
                    Обновить описание группы
                </button>
                <button type="button" (click)="groupDescription.set(null)">
                    Удалить собственное описание
                </button>
            </section>
            <section>
                <h2>Уведомления поверх Drawer</h2>
                <button id="drawer-background" type="button" (click)="drawerOpened.set(true)">
                    Открыть Drawer
                </button>
                <ui-drawer [(open)]="drawerOpened">
                    <ui-drawer-content>
                        <ui-drawer-title>Проверка Drawer</ui-drawer-title>
                        <input aria-label="Текст Drawer" />
                        <button type="button" (click)="showToast()">Показать уведомление</button>
                        <ui-popover [closeOnInteractOutside]="false">
                            <button type="button" uiPopoverTrigger>Вложенный Popover Drawer</button>
                            <ui-popover-content aria-label="Вложенный Popover Drawer">
                                <input aria-label="Текст вложенного Popover" />
                            </ui-popover-content>
                        </ui-popover>
                        <output id="toast-action">{{ toastAction() }}</output>
                    </ui-drawer-content>
                </ui-drawer>
            </section>
        </main>
        <ui-toaster />
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegressionsComponent {
    protected readonly nativeDisabled = signal(true);
    protected readonly text = signal('Исходный текст');
    protected readonly cancelReset = signal(false);
    protected readonly timeValue = signal('14:00');
    protected readonly timeStep = signal(900);
    protected readonly selection = new FormControl('a');
    protected readonly combination = new FormControl('a');
    protected readonly choices = [
        { value: 'a', label: 'Первый' },
        { value: 'b', label: 'Второй' },
    ];
    protected readonly note = new FormControl('Короткий текст');
    protected readonly signalModel = signal({ note: 'Текст Signal Forms' });
    protected readonly fields = form(this.signalModel);
    protected readonly radio = signal('a');
    protected readonly drawerOpened = signal(false);
    protected readonly toastAction = signal(false);
    protected readonly groupDescription = signal<string | null>('radio-own-help');
    protected readonly stepperValue = signal<number | null>(1);
    protected readonly stepperEntries = signal<
        readonly { readonly id: string; readonly step: number }[]
    >([
        { id: 'Шаг A', step: 1 },
        { id: 'Шаг B', step: 2 },
        { id: 'Шаг C', step: 4 },
    ]);
    private readonly toast = inject(UiToastService);

    /**
     * Short and long levels exercise intrinsic drawer height and native scrolling.
     */
    protected readonly mobileCascadeItems: readonly UiCascadeSelectItem[] = [
        {
            value: 'short',
            label: 'Один город',
            children: [{ value: 'short-city', label: 'Единственный город' }],
        },
        {
            value: 'long',
            label: 'Много городов',
            children: Array.from({ length: 60 }, (_, index) => ({
                value: `mobile-city-${index}`,
                label: `Мобильный город ${index + 1}`,
            })),
        },
    ];

    protected readonly cascadeItems: readonly UiCascadeSelectItem[] = Array.from(
        { length: 8 },
        (_, index) => ({
            value: `country-${index}`,
            label: `Страна ${index + 1}`,
            children: [{ value: `city-${index}`, label: `Город ${index + 1}` }],
        }),
    );

    /**
     * Writes long text through CVA with form events suppressed. Height must update without
     * valueChanges or an explicit render.
     */
    protected setSilentText(): void {
        this.note.setValue(
            Array.from({ length: 30 }, (_, index) => `Строка ${index + 1}`).join('\n'),
            { emitEvent: false },
        );
    }

    /**
     * Inserts a view before the existing steps and renumbers them. Activation and keyboard
     * navigation must still reach every original item.
     */
    protected insertStepperEntry(): void {
        this.stepperEntries.set([
            { id: 'Новый шаг', step: 1 },
            { id: 'Шаг A', step: 2 },
            { id: 'Шаг B', step: 3 },
            { id: 'Шаг C', step: 4 },
        ]);
    }

    /**
     * Cancels reset on a form ancestor after field handlers run. A trusted click exercises browser
     * microtask checkpoints during event bubbling.
     */
    protected onNativeReset(event: Event): void {
        if (this.cancelReset()) {
            event.preventDefault();
        }
    }

    /**
     * Offsets a daily time step by the smallest possible amount. Rounding must not admit an extra
     * millisecond.
     */
    protected setTimePrecisionCase(): void {
        this.timeStep.set(86400);
        this.timeValue.set('00:00:00.001');
    }

    /**
     * Shows a global notification with an accessible action above a modal Drawer. An infinite
     * duration lets the test dismiss it without timers.
     */
    protected showToast(): void {
        this.toast.show('Результат операции', {
            duration: Infinity,
            action: {
                label: 'Подтвердить уведомление',
                onClick: (): void => this.toastAction.set(true),
            },
        });
    }
}
