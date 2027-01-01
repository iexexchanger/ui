import { isUiReplay } from '../../utils/activation';
import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { injectUiText, uiLabel, UiRegionBindings, uiWeekday } from '../../utils/locale';
import type { UiPanelPresentation } from '../../core/overlay/adaptive';
import { UiNativeFormName } from '../../utils/native-form-name';
import { UiNativeDisabledState } from '../../utils/native-disabled';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    contentChild,
    effect,
    forwardRef,
    inject,
    input,
    linkedSignal,
    model,
    output,
    resource,
    untracked,
    signal,
    viewChild,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor, ValidationErrors, Validator } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import { CalendarDays, X } from '@lucide/icons';
import { CalendarDate } from '@internationalized/date';
import type { CalendarIdentifier } from '@internationalized/date';
import { UiCalendarComponent } from '../calendar/calendar.component';
import { UiCalendarDayDirective } from '../calendar/calendar-day.directive';
import {
    formatCalendarDate,
    getCalendarSelectionStart,
    getTodayCalendarDate,
    isCalendarRange,
    normalizeCalendarSelection,
    toCalendarDate,
} from '../calendar/calendar.utils';
import type {
    UiCalendarCaptionLayout,
    UiCalendarExternalDate,
    UiCalendarFirstDayOfWeek,
    UiCalendarLabels,
    UiCalendarMode,
    UiCalendarPreset,
    UiCalendarSelection,
    UiCalendarSize,
} from '../calendar';
import {
    UiPopoverComponent,
    UiPopoverTriggerDirective,
} from '../popover';
import { UiPopoverContentComponent } from '../popover/popover-content.component';
import { UiButtonComponent } from '../button';
import {
    UiInputGroupComponent,
    UiInputGroupInputDirective,
    UiInputGroupAddonComponent,
    UiInputGroupButtonDirective,
} from '../input-group';
import { UiInputDirective } from '../input/input.directive';
import type { UiInputSize } from '../input';
import { inputButtonVariants } from '../input/input.variants';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { mergeIds } from '../form/form.utils';
import { cn, isDomNode, UiIdGenerator } from '../../utils';
import type { UiDateParser } from './date-picker.types';
import { parseDatePickerInput } from './date-picker.utils';
import { isDatePickerTimeStepValid } from './date-picker-time';

/**
 * Combines Popover and Calendar, loading the calendar grid on first open in the browser. Stores a
 * calendar day separately from optional time without converting it to a UTC instant. Supports
 * Angular Forms and Signal Forms.
 *
 * Time step validation still applies with the portal closed, and native submission omits invalid
 * times. In button mode the accessible name includes the label and date. A separate description
 * conveys required status because buttons do not support it.
 */
@Component({
    selector: 'ui-date-picker',
    imports: [
        UiDraftValueDirective,
        NgTemplateOutlet,
        UiControlGlyphComponent,
        UiCalendarComponent,
        UiCalendarDayDirective,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
        UiButtonComponent,
        UiInputGroupComponent,
        UiInputGroupInputDirective,
        UiInputGroupAddonComponent,
        UiInputGroupButtonDirective,
        UiInputDirective,
    ],
    templateUrl: './date-picker.component.html',
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiDatePickerComponent),
            multi: true,
        },
        {
            provide: NG_VALIDATORS,
            useExisting: forwardRef(() => UiDatePickerComponent),
            multi: true,
        },
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiDatePickerComponent) },
    ],
    host: {
        'data-slot': 'date-picker',
        '[class]': 'hostClass()',
        '[attr.dir]': 'direction()',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
    exportAs: 'uiDatePicker',
})
export class UiDatePickerComponent
    implements
        OnInit,
        OnChanges,
        ControlValueAccessor,
        Validator,
        FormValueControl<UiCalendarSelection>,
        UiFormControlBridge
{
    private readonly regional = new UiRegionBindings();
    private readonly translateUi = injectUiText();
    protected readonly uiClearText = computed(() => this.translateUi('ui.datePicker.clear', $localize`:@@ui.datePicker.clear:Очистить дату`, 'Clear date'));
    protected readonly uiOpenCalendarText = computed(() => this.translateUi('ui.datePicker.openCalendar', $localize`:@@ui.datePicker.openCalendar:Открыть календарь`, 'Open calendar'));
    protected readonly uiSelectionText = computed(() => this.translateUi('ui.datePicker.selection', $localize`:@@ui.datePicker.selection:Выбор даты`, 'Choose date'));
    protected readonly uiRequiredText = computed(() => this.translateUi('ui.datePicker.required', $localize`:@@ui.datePicker.required:Обязательное поле`, 'Required field'));
    protected readonly uiTimeText = computed(() => this.translateUi('ui.datePicker.time', $localize`:@@ui.datePicker.time:Время`, 'Time'));
    protected readonly uiDoneText = computed(() => this.translateUi('ui.datePicker.done', $localize`:@@ui.datePicker.done:Готово`, 'Done'));
    protected readonly uiLoadingText = computed(() => this.translateUi('ui.datePicker.loading', $localize`:@@ui.datePicker.loading:Загрузка календаря`, 'Loading calendar'));
    protected readonly uiLoadErrorText = computed(() => this.translateUi('ui.datePicker.loadError', $localize`:@@ui.datePicker.loadError:Не удалось загрузить календарь. Обновите страницу и попробуйте ещё раз.`, 'Unable to load the calendar. Refresh the page and try again.'));
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-date-picker-');
    private readonly formState = signal<UiFormControlState | null>(null);
    private readonly formDisabled = signal(false);
    protected readonly parseFailed = signal(false);
    private readonly request = signal<{ text: string; serial: number } | undefined>(undefined);
    private serial = 0;
    /** Identifies the parse request that must finish an earlier ControlValueAccessor blur. */
    private blurCommitSerial: number | null = null;
    private initialValue: UiCalendarSelection = null;
    private initialTime = '';
    private valueProvided = false;
    private hasWrittenValue = false;
    /**
     * Decide before `valueChange` callbacks run and apply the decision to the same day. A handler
     * can synchronously disable the form after accepting the change.
     */
    private calendarSelectionAccepted: boolean | null = null;
    private onChange: (value: UiCalendarSelection) => void = () => {};
    private onTouched: () => void = () => {};
    private onValidatorChange: () => void = () => {};
    private readonly editableInput = viewChild<ElementRef<HTMLInputElement>>('dateInput');
    private readonly fieldControl = viewChild('fieldControl', { read: ElementRef<HTMLElement> });
    protected readonly popover = viewChild.required(UiPopoverComponent);
    /**
     * The portal inherits the fieldset's disabled state through the native input or trigger.
     * Disabling cancels parsing and closes the calendar without moving outside focus.
     */
    private readonly nativeDisabled = new UiNativeDisabledState(
        () => this.fieldControl()?.nativeElement,
        () => {
            this.cancelParsing();
            this.open.set(false);
        },
    );
    protected readonly calendarIcon = CalendarDays;
    protected readonly clearIcon = X;
    protected readonly dayTemplate = contentChild(UiCalendarDayDirective);
    /**
     * Points to loading or error feedback before the portal can handle outside presses. Looking it
     * up by name preserves lazy loading.
     */
    private readonly calendarFallback = viewChild<ElementRef<HTMLElement>>('calendarFallback');

    /**
     * The value shape follows the calendar mode. A separate `time` model keeps time zone offsets
     * from shifting the date.
     */
    readonly value = model<UiCalendarSelection>(null);
    readonly defaultValue = input<UiCalendarSelection>(null);
    readonly mode = input<UiCalendarMode>('single');
    readonly time = model('');
    readonly showTime = input(false, { transform: booleanAttribute });
    /**
     * Time increment in seconds from midnight, including fractions. Native forms and Angular Forms
     * validate it even when the portal is closed. Invalid or nonpositive steps default to 60
     * seconds.
     */
    readonly timeStep = input(60);
    readonly timeName = input('');
    readonly open = model(false);
    readonly touched = model(false);
    readonly touch = output<void>();
    readonly dateSelect = output<CalendarDate>();
    readonly editable = input(false, { transform: booleanAttribute });
    readonly clearable = input(false, { transform: booleanAttribute });
    readonly closeOnSelect = input<boolean | null>(null);
    readonly parser = input<UiDateParser>(parseDatePickerInput);
    readonly placeholder = input($localize`:@@ui.datePicker.placeholder:Выберите дату`);
    protected readonly localizedPlaceholder = uiLabel(this.placeholder, 'ui.datePicker.placeholder', 'Choose a date');
    readonly invalidText = input(
        $localize`:@@ui.datePicker.invalidText:Введите корректную доступную дату`,
    );
    protected readonly localizedInvalidText = uiLabel(this.invalidText, 'ui.datePicker.invalidText', 'Enter an available date');
    /**
     * Explains an invalid time in the field's shared error area.
     */
    protected readonly invalidTimeText = computed(() => this.translateUi('ui.datePicker.invalidTime', $localize`:@@ui.datePicker.invalidTime:Выберите время с допустимым шагом`, 'Choose a valid time interval'));
    readonly size = input<UiInputSize>('default');
    /**
     * Sets the calendar grid size. Without an explicit binding the modal layout uses
     * large touch cells and the connected layout keeps the default grid.
     */
    readonly calendarSize = input<UiCalendarSize>('default');
    protected readonly explicitCalendarSize = signal(false);
    readonly captionLayout = input<UiCalendarCaptionLayout>('label');
    readonly numberOfMonths = input<number | null>(null);
    readonly minValue = input<UiCalendarExternalDate>(null);
    readonly maxValue = input<UiCalendarExternalDate>(null);
    readonly startMonth = input<UiCalendarExternalDate>(null);
    readonly endMonth = input<UiCalendarExternalDate>(null);
    readonly defaultMonth = input<UiCalendarExternalDate>(null);
    readonly bookedDates = input<readonly UiCalendarExternalDate[] | null>(null);
    readonly isDateUnavailable = input<((date: CalendarDate) => boolean) | null>(null);
    readonly excludeDisabled = input(false, { transform: booleanAttribute });
    readonly minSelection = input(0);
    readonly maxSelection = input<number | null>(null);
    readonly fixedWeeks = input(false, { transform: booleanAttribute });
    readonly showWeekNumbers = input(false, { transform: booleanAttribute });
    readonly showOutsideDays = input(true, { transform: booleanAttribute });
    readonly locale = input('ru-RU');
    protected readonly effectiveLocale = this.regional.resolve('locale', this.locale, (region) => region.locale);
    readonly timeZone = input('UTC');
    protected readonly effectiveTimeZone = this.regional.resolve('timeZone', this.timeZone, (region) => region.timezone);
    readonly calendar = input<CalendarIdentifier>('gregory');
    readonly firstDayOfWeek = input<UiCalendarFirstDayOfWeek | undefined>(undefined);
    protected readonly effectiveFirstDayOfWeek = this.regional.resolve('firstDayOfWeek', this.firstDayOfWeek, uiWeekday);
    readonly direction = input<'ltr' | 'rtl' | null>(null, { alias: 'dir' });
    readonly labels = input<Partial<UiCalendarLabels>>({});
    readonly presets = input<readonly UiCalendarPreset[] | null>(null);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly readonly = input(false, { transform: booleanAttribute });
    readonly invalid = input(false, { transform: booleanAttribute });
    readonly required = input(false, { transform: booleanAttribute });
    readonly id = input<string | null>(null);
    readonly name = input('');

    /**
     * Uses the Signal Forms name unless the caller explicitly sets `name`.
     */
    private readonly nativeFormName = new UiNativeFormName(this.name);
    protected readonly nativeName = this.nativeFormName.value;
    /**
     * Names the editable input or the calendar button. The button includes the visible date
     * or prompt once. Without an explicit name, it uses the form label when available.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });
    readonly className = input('', { alias: 'class' });
    readonly contentClass = input('');

    protected readonly controlId = computed(
        () => this.id() ?? this.formState()?.id ?? this.fallbackId,
    );
    /**
     * Combines form signals with the fieldset's live native state. Reading the DOM at interaction
     * time avoids a stale computed value between a synchronous parent change and MutationObserver
     * delivery.
     */
    protected isDisabled(): boolean {
        return this.disabled() || this.formDisabled() || this.formState()?.disabled === true ||
            this.nativeDisabled.isDisabled();
    }
    protected readonly isRequired = computed(
        () => this.required() || this.formState()?.required === true,
    );
    protected readonly isInvalid = computed(
        () =>
            this.invalid() ||
            this.parseFailed() ||
            this.hasInvalidTime() ||
            this.formState()?.invalid === true,
    );
    /**
     * Links the control to caller hints, form descriptions, and local validation messages. Each ID
     * is announced once.
     */
    protected readonly describedBy = computed(() =>
        mergeIds(
            this.ariaDescribedBy(),
            this.formState()?.describedBy,
            this.isRequired() && !(this.editable() && this.mode() === 'single')
                ? `${this.controlId()}-required` : null,
            this.parseFailed() || this.hasInvalidTime() ? `${this.controlId()}-error` : null,
        ),
    );
    protected readonly selection = computed(() =>
        normalizeCalendarSelection(this.value(), this.mode(), this.effectiveTimeZone()),
    );
    protected readonly dates = computed(() => {
        const value = this.selection();
        return isCalendarRange(value)
            ? [value.start, value.end].filter((date): date is CalendarDate => date !== null)
            : Array.isArray(value)
              ? value
              : value
                ? [value]
                : [];
    });
    /**
     * Optional calendar presentation. Defaults to the nearest adaptive policy and keeps
     * the native popover lifecycle when no policy is installed.
     */
    readonly presentation = input<UiPanelPresentation>();
    protected readonly monthCount = computed(
        () => this.numberOfMonths() ?? (this.mode() === 'range' ? 2 : 1),
    );
    protected readonly formattedValue = computed(() =>
        this.dates()
            .map((date) =>
                formatCalendarDate(
                    date,
                    this.effectiveLocale(),
                    this.editable()
                        ? { year: 'numeric', month: '2-digit', day: '2-digit', calendar: 'gregory' }
                        : { year: 'numeric', month: 'short', day: 'numeric' },
                ),
            )
            .join(this.mode() === 'range' ? ' – ' : ', '),
    );
    /**
     * Keep visible text in the button name for voice commands. A prompt that already
     * names the field should be announced only once.
     */
    protected readonly triggerLabel = computed((): string | null => {
        const fieldLabel = this.ariaLabel();
        if (!fieldLabel) return null;

        const visibleText = this.formattedValue() || this.localizedPlaceholder();
        if (!visibleText || visibleText === fieldLabel) return fieldLabel;

        return `${fieldLabel} ${visibleText}`;
    });
    /**
     * Combines the registered form label with the current date when the field has no explicit
     * `aria-label`. An explicit name still takes precedence.
     */
    protected readonly triggerLabelledBy = computed(() => {
        const formLabel = this.formState()?.labelledBy;
        return !this.ariaLabel() && formLabel ? `${formLabel} ${this.controlId()}-value` : null;
    });
    protected readonly draft = linkedSignal(() => this.formattedValue());
    /**
     * Keeps the last confirmed date for Escape or cancellation. While a draft is unconfirmed,
     * native FormData omits the old date and both Angular form APIs report a parse error.
     */
    protected readonly hasUnconfirmedDraft = computed(
        () => this.editable() && this.mode() === 'single' && this.draft() !== this.formattedValue(),
    );
    protected readonly parsingInvalid = computed(
        () => this.parseFailed() || this.hasUnconfirmedDraft() || this.request() !== undefined,
    );
    /**
     * Validates the separate time model independently of the portal. Read-only and disabled
     * controls remain exempt from native constraint validation.
     */
    protected readonly hasInvalidTime = computed(
        () =>
            this.showTime() &&
            !this.readonly() &&
            !this.isDisabled() &&
            !isDatePickerTimeStepValid(this.time(), this.timeStep()),
    );
    private readonly validationErrors = computed<ValidationErrors | null>(() => {
        const errors: ValidationErrors = {};
        if (this.parsingInvalid()) {
            errors['dateParse'] = {
                message: this.localizedInvalidText(),
                pending: this.request() !== undefined,
            };
        } else if (this.isRequired() && !this.hasCompleteSelection()) {
            errors['required'] = true;
        }
        if (this.hasInvalidTime()) {
            errors['timeStep'] = {
                message: this.invalidTimeText(),
                step: this.timeStep(),
                actualValue: this.time(),
            };
        }
        return Object.keys(errors).length > 0 ? errors : null;
    });
    protected readonly hostClass = computed(() => cn('block min-w-0', this.className()));
    /**
     * Uses the same field colors and corner radius in both Date Picker modes. Toggling `editable`
     * changes how the user enters dates without changing the field surface. The trigger fills the
     * remaining flex space so the clear button stays inside the container, including in RTL.
     */
    protected readonly triggerClass = computed<string>(() => {
        return inputButtonVariants({
            size: this.size(),
            className: cn('min-w-0 flex-1 w-auto justify-start', !this.dates().length && 'text-muted-foreground'),
        });
    });
    protected readonly popupClass = computed(() =>
        cn('w-auto max-w-[calc(100vw-1rem)] p-0', this.contentClass()),
    );

    /**
     * A new resource request cancels the previous parse so a stale asynchronous response cannot
     * overwrite a newer date.
     */
    protected readonly parsed = resource({
        params: () => {
            const request = this.request();
            return request
                ? {
                      ...request,
                      parser: this.parser(),
                      locale: this.effectiveLocale(),
                      timeZone: this.effectiveTimeZone(),
                  }
                : undefined;
        },
        loader: async ({ params, abortSignal }) =>
            params.parser(params.text, {
                locale: params.locale,
                timeZone: params.timeZone,
                referenceDate: getTodayCalendarDate(params.timeZone),
                signal: abortSignal,
            }),
    });

    /**
     * Applies the latest parse result and registers native reset handling. Outside presses can
     * dismiss loading and error states. Destruction cancels the resource and removes form and
     * document listeners.
     */
    constructor() {
        // Before CDK creates the portal, or after a load error, an outside press cancels opening
        // even when the browser keeps focus in place. Once loaded, Popover alone handles outside
        // dismissal.
        afterRenderEffect((cleanup) => {
            if (!this.calendarFallback()) {
                return;
            }
            const owner = this.element.ownerDocument;
            /**
             * Cancels a pending open request when focus moves to another field.
             */
            const dismiss = (event: PointerEvent): void => {
                if (!event.composedPath().includes(this.element)) {
                    this.popover().closePopover();
                }
            };
            owner.addEventListener('pointerdown', dismiss, true);
            cleanup(() => owner.removeEventListener('pointerdown', dismiss, true));
        });

        afterRenderEffect((cleanup) => {
            const ownerDocument = this.element.ownerDocument;
            // The Calendar lives in a CDK portal, so events do not bubble through the Date Picker
            // host. Track focusout only on nodes owned by this field and treat the trigger and
            // portal as one interaction region.
            const onFocusOut = (event: FocusEvent): void => {
                const source = event.target;
                const panel = this.popover().getContentElement();
                if (
                    isDomNode(source) &&
                    (this.element.contains(source) || panel?.contains(source))
                ) {
                    this.onFocusOut(event);
                }
            };
            ownerDocument.addEventListener('focusout', onFocusOut);
            cleanup(() => ownerDocument.removeEventListener('focusout', onFocusOut));
        });
        effect(() => {
            this.validationErrors();
            untracked(() => this.onValidatorChange());
        });
        afterRenderEffect(() => {
            const invalid = this.parsingInvalid();
            const message = this.localizedInvalidText();
            this.editableInput()?.nativeElement.setCustomValidity(invalid ? message : '');
        });
        effect(() => {
            const status = this.parsed.status();
            const request = this.request();
            if (!request || (status !== 'resolved' && status !== 'error')) {
                return;
            }
            const date = this.parsed.hasValue() ? this.parsed.value() : null;
            untracked(() => {
                const completesBlur = this.blurCommitSerial === request.serial;
                this.blurCommitSerial = null;
                this.request.set(undefined);
                if (this.isDisabled() || this.readonly()) {
                    return;
                }
                if (!date || !this.dateAllowed(date)) {
                    this.parseFailed.set(true);
                } else {
                    this.parseFailed.set(false);
                    this.commit(date);
                    // Parsing may finish after native focusout. Without this continuation,
                    // `updateOn: 'blur'` would leave the result pending until the next visit. Only
                    // a real blur qualifies. Enter and selection inside the panel do not mark the
                    // control as touched.
                    if (completesBlur) this.onTouched();
                }
            });
        });
        effect(() => {
            if (this.isDisabled() || this.readonly()) {
                untracked(() => {
                    this.cancelParsing();
                    this.draft.set(this.formattedValue());
                    this.open.set(false);
                });
            }
        });
        afterRenderEffect((cleanup) => {
            const release = this.nativeReset.bind(
                () => this.element.closest('form'),
                () => {
                    if (!this.hasWrittenValue) {
                        this.cancelParsing();
                        this.value.set(this.initialValue);
                        this.draft.set(this.formattedValue());
                        this.time.set(this.initialTime);
                        this.touched.set(false);
                        this.open.set(false);
                    }
                    // The ControlValueAccessor keeps the model. Restore the draft after the
                    // browser's default action.
                    const input = this.editableInput()?.nativeElement;
                    if (input) {
                        input.value = this.draft();
                    }
                },
            );
            cleanup(release);
        });
    }

    /**
     * Records explicit model and name bindings before applying form defaults.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.regional.update(changes);
        if (changes['calendarSize']) this.explicitCalendarSize.set(true);
        this.nativeFormName.onChanges(changes);
        this.valueProvided ||= !!changes['value'];
        if (changes['value']) {
            this.cancelParsing();
        }
    }

    /**
     * Applies `defaultValue` only without a form or external binding.
     */
    ngOnInit(): void {
        this.nativeFormName.initialize();
        if (!this.valueProvided) {
            this.value.set(this.defaultValue());
        }
        this.initialValue = this.selection();
        this.initialTime = this.time();
    }

    /**
     * Normalizes an incoming form value and cancels any pending parse of older text.
     */
    writeValue(value: unknown): void {
        this.valueProvided = true;
        this.hasWrittenValue = true;
        this.cancelParsing();
        this.value.set(normalizeCalendarSelection(value, this.mode(), this.effectiveTimeZone()));
        this.draft.set(this.formattedValue());
    }

    /**
     * Reports calendar selections and confirmed text input to the model.
     */
    registerOnChange(callback: (value: UiCalendarSelection) => void): void {
        this.onChange = callback;
    }

    /**
     * Marks the form control as touched when the interaction ends.
     */
    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    /**
     * Keeps form-level disabling separate from the `disabled` input.
     */
    setDisabledState(disabled: boolean): void {
        this.formDisabled.set(disabled);
    }

    /**
     * Associates the native trigger with its Field label, error, and state.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formState.set(state);
    }

    /**
     * Reactive Forms and the Signal Forms adapter both use `NG_VALIDATORS`. A parse error belongs
     * to the text, so the old model value cannot make the field valid until the draft is corrected
     * or discarded.
     */
    validate(): ValidationErrors | null {
        return this.validationErrors();
    }

    registerOnValidatorChange(callback: () => void): void {
        this.onValidatorChange = callback;
    }

    /**
     * Calendar changes cancel pending text parsing. A range closes after both endpoints are
     * selected. Multiple selection stays open by default.
     */
    protected select(value: UiCalendarSelection): void {
        this.calendarSelectionAccepted = !this.isDisabled() && !this.readonly();
        if (!this.calendarSelectionAccepted) {
            return;
        }
        this.cancelParsing();
        this.commit(value);
        const complete = this.mode() === 'single' || (isCalendarRange(value) && value.end !== null);
        if ((this.closeOnSelect() ?? !this.showTime()) && complete && this.mode() !== 'multiple') {
            if (this.popover().modalPanel()) this.popover().closePopover({ restoreFocus: true });
            else this.open.set(false);
        }
        this.touched.set(true);
    }

    /**
     * Forwards a day selection only while the control is enabled. A native fieldset can become
     * disabled before the portal updates. During that gap, suppress both the model write and
     * `dateSelect`. An accepted selection still emits if its `valueChange` handler disables the
     * form synchronously to save it.
     *
     * @param date Day selected in the embedded calendar.
     */
    protected onDateSelect(date: CalendarDate): void {
        const accepted = this.calendarSelectionAccepted ?? (!this.isDisabled() && !this.readonly());
        this.calendarSelectionAccepted = null;
        if (accepted) {
            this.dateSelect.emit(date);
        }
    }

    /**
     * Stores the value and synchronizes the displayed text without emitting a second change.
     */
    private commit(value: UiCalendarSelection): void {
        this.value.set(value);
        this.onChange(value);
        this.draft.set(this.formattedValue());
    }

    /**
     * Keeps manually edited text as a draft until Enter or focus loss.
     */
    protected onInput(event: Event): void {
        if (!this.isDisabled() && !this.readonly() && event.target instanceof HTMLInputElement) {
            this.cancelParsing();
            this.draft.set(event.target.value);
            // Validate synchronously between input and the next render so a submit button cannot
            // send the previous date.
            event.target.setCustomValidity(this.parsingInvalid() ? this.localizedInvalidText() : '');
            this.onValidatorChange();
        }
    }

    /**
     * Empty input clears the date. Edited text starts a cancelable parse. Opening the calendar does
     * not reparse the formatted value.
     */
    protected parseDraft(): void {
        if (this.isDisabled() || this.readonly() || this.draft() === this.formattedValue()) {
            return;
        }
        if (!this.draft().trim()) {
            this.clear();
        } else {
            this.request.set({ text: this.draft(), serial: ++this.serial });
        }
    }

    /**
     * Enter confirms the date, Escape cancels the draft, and ArrowDown opens the grid. Before the
     * portal appears, Escape also cancels opening and keeps focus in the field. The browser handles
     * IME composition and system shortcuts. Replayed keys precede the current draft, so they
     * must not confirm or discard it or open a calendar after the visitor has moved on.
     *
     * @param event Keyboard event from the native date input.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (isUiReplay(event)) return;
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            this.parseDraft();
        } else if (event.key === 'Escape') {
            if (this.open() && !this.popover().getContentElement()) {
                event.preventDefault();
                this.popover().closePopover();
            }
            this.cancelParsing();
            this.draft.set(this.formattedValue());
        } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            this.popover().openPopover();
        }
    }

    /**
     * Clears the date and its error together while retaining the separate time.
     */
    protected clear(): void {
        if (this.isDisabled() || this.readonly()) {
            return;
        }
        this.cancelParsing();
        this.commit(null);
        this.touched.set(true);
    }

    /**
     * Removes the resource request so a late response cannot restore a cleared date.
     */
    private cancelParsing(): void {
        // In Angular 22, setting `params` to undefined idles the resource without aborting an
        // active loader. A local write aborts the signal and clears PendingTasks before the request
        // leaves component state.
        this.parsed.set(undefined);
        this.request.set(undefined);
        this.parseFailed.set(false);
        this.blurCommitSerial = null;
    }

    /**
     * Applies the same date constraints to typed input and calendar selections.
     */
    private dateAllowed(date: CalendarDate): boolean {
        const minimum = toCalendarDate(this.minValue(), this.effectiveTimeZone());
        const maximum = toCalendarDate(this.maxValue(), this.effectiveTimeZone());
        return (
            (!minimum || date.compare(minimum) >= 0) &&
            (!maximum || date.compare(maximum) <= 0) &&
            !this.isDateUnavailable()?.(date) &&
            !this.bookedDates()?.some(
                (booked) => toCalendarDate(booked, this.effectiveTimeZone())?.compare(date) === 0,
            )
        );
    }

    /**
     * Updates the separate time model from the native input when interaction is allowed.
     */
    protected onTimeInput(event: Event): void {
        if (!this.isDisabled() && !this.readonly() && event.target instanceof HTMLInputElement) {
            this.time.set(event.target.value);
        }
    }

    /**
     * Moving into this field's portal continues the interaction. Moving to another field counts as
     * leaving even with the panel open, including after reset.
     */
    protected onFocusOut(event: FocusEvent): void {
        // Applying modal isolation can blur the trigger before the calendar registers.
        if (this.open() && this.popover().modalPanel()) return;
        if (
            isDomNode(event.relatedTarget) &&
            (this.element.contains(event.relatedTarget) ||
                this.popover().getContentElement()?.contains(event.relatedTarget))
        ) {
            return;
        }
        // If Tab leaves before the portal mounts, loading the positioning code and grid must not
        // reclaim focus.
        if (!this.popover().getContentElement()) {
            this.popover().closePopover();
        }
        this.markTouched();
    }

    /**
     * Synchronizes touched state across Angular Forms and Signal Forms.
     */
    private markTouched(): void {
        this.touched.set(true);
        this.blurCommitSerial = this.request()?.serial ?? null;
        this.onTouched();
        this.touch.emit();
    }

    /**
     * Closing the panel returns focus to the same field's trigger. Record the UI interaction but
     * defer the ControlValueAccessor blur until focus leaves the field.
     */
    protected onOpenChange(open: boolean): void {
        this.open.set(open);
        if (!open) {
            this.touched.set(true);
        }
    }

    /**
     * Enforces required validation in the native form. Cancels the browser's default invalid
     * handling and focuses the visible control.
     */
    protected onNativeInvalid(event: Event): void {
        event.preventDefault();
        this.markTouched();
        this.element.ownerDocument.getElementById(this.controlId())?.focus({ preventScroll: true });
    }

    /**
     * An incomplete range does not satisfy a required date.
     */
    protected hasCompleteSelection(): boolean {
        const selection = this.selection();
        return isCalendarRange(selection) ? selection.end !== null : this.dates().length > 0;
    }

    /**
     * Returns the panel's initial date without changing the stored value.
     */
    protected initialMonth(): UiCalendarExternalDate {
        return getCalendarSelectionStart(this.selection()) ?? this.defaultMonth();
    }
}
