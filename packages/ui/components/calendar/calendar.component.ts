import { preventUiDefault } from '../../utils/activation';
import { injectUiText, UiRegionBindings, uiWeekday } from '../../utils/locale';
import { UiNativeFormName } from '../../utils/native-form-name';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Injector,
    afterNextRender,
    afterRenderEffect,
    booleanAttribute,
    computed,
    contentChild,
    forwardRef,
    inject,
    input,
    linkedSignal,
    model,
    output,
    signal,
} from '@angular/core';
import type { AfterRenderRef, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import { ChevronLeft, ChevronRight } from '@lucide/icons';
import {
    CalendarDate,
    createCalendar,
    endOfWeek,
    fromDate,
    getLocalTimeZone,
    startOfMonth,
    startOfWeek,
    toCalendar,
    toCalendarDate as intlToCalendarDate,
} from '@internationalized/date';
import type { CalendarIdentifier } from '@internationalized/date';
import { cn, isDomNode, UiIdGenerator } from '../../utils';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { mergeIds } from '../form/form.utils';
import { UiButtonComponent } from '../button';
import type { UiButtonVariant } from '../button';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '../select';
import { UiCalendarDayDirective } from './calendar-day.directive';
import { calendarWeekdays } from './calendar-weekdays';
import type {
    UiCalendarCaptionLayout,
    UiCalendarCell,
    UiCalendarExternalDate,
    UiCalendarFirstDayOfWeek,
    UiCalendarLabels,
    UiCalendarMode,
    UiCalendarMonth,
    UiCalendarPreset,
    UiCalendarSelection,
    UiCalendarSize,
} from './calendar.types';
import {
    buildCalendarWeeks,
    buildMonthOptions,
    buildNextRangeValue,
    buildYearOptions,
    getCalendarYearKey,
    canNavigateToMonth,
    clampMonth,
    formatCalendarDate,
    getCalendarSelectionStart,
    isCalendarRange,
    isDateWithinInclusiveRange,
    normalizeCalendarPresets,
    normalizeCalendarSelection,
    toCalendarDate,
    toCalendarDateArray,
} from './calendar.utils';

/**
 * Uses one calendar grid for single dates, multiple dates, and ranges. Calendar arithmetic
 * avoids fixed day lengths in milliseconds, accounting for daylight saving changes, leap years,
 * and calendar conversions. The group describes the selection as a whole. Each month grid
 * exposes its own read-only state.
 */
@Component({
    selector: 'ui-calendar',
    imports: [
        NgTemplateOutlet,
        UiControlGlyphComponent,
        UiButtonComponent,
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
    ],
    templateUrl: './calendar.component.html',
    styleUrl: './calendar.component.scss',
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiCalendarComponent),
            multi: true,
        },
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiCalendarComponent) },
    ],
    host: {
        'data-slot': 'calendar',
        '[class]': 'hostClass()',
        '[attr.dir]': 'direction()',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-describedby]': 'null',
        '[attr.data-mode]': 'mode()',
        '[attr.data-size]': 'size()',
        '[attr.data-disabled]': 'isDisabled() ? "" : null',
        '(focusout)': 'onFocusOut($event)',
    },
    exportAs: 'uiCalendar',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCalendarComponent
    implements
        OnChanges,
        OnInit,
        ControlValueAccessor,
        FormValueControl<UiCalendarSelection>,
        UiFormControlBridge
{
    private readonly regional = new UiRegionBindings();
    private readonly translateUi = injectUiText();
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly injector = inject(Injector);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly calendarId = inject(UiIdGenerator).getId('ui-calendar-');
    protected readonly previousIcon = ChevronLeft;
    protected readonly nextIcon = ChevronRight;
    protected readonly dayTemplate = contentChild(UiCalendarDayDirective);

    /**
     * Single selection uses `CalendarDate | null`, `multiple` uses an array, and `range` uses
     * `{ start, end }`. An incomplete range has `end: null`.
     */
    readonly value = model<UiCalendarSelection>(null);
    readonly mode = input<UiCalendarMode>('single');
    readonly defaultValue = input<
        UiCalendarSelection | UiCalendarExternalDate | readonly UiCalendarExternalDate[]
    >(null);
    readonly touched = model(false);
    /** Signals the end of an interaction to Signal Forms without a CVA adapter. */
    readonly touch = output<void>();
    readonly dateSelect = output<CalendarDate>();

    /**
     * `month` controls navigation independently of the selection.
     */
    readonly month = model<CalendarDate | null>(null);
    readonly defaultMonth = input<UiCalendarExternalDate>(null);
    readonly minValue = input<UiCalendarExternalDate>(null);
    readonly maxValue = input<UiCalendarExternalDate>(null);
    readonly startMonth = input<UiCalendarExternalDate>(null);
    readonly endMonth = input<UiCalendarExternalDate>(null);
    readonly numberOfMonths = input(1);
    readonly pagedNavigation = input(false, { transform: booleanAttribute });
    readonly hideNavigation = input(false, { transform: booleanAttribute });
    readonly disableNavigation = input(false, { transform: booleanAttribute });

    /**
     * `minSelection` and `maxSelection` limit the number of dates or nights in a range.
     * `excludeDisabled` rejects ranges that cross an unavailable day.
     */
    readonly minSelection = input(0);
    readonly maxSelection = input<number | null>(null);
    readonly excludeDisabled = input(false, { transform: booleanAttribute });
    readonly bookedDates = input<readonly UiCalendarExternalDate[] | null>(null);
    readonly isDateUnavailable = input<((date: CalendarDate) => boolean) | null>(null);
    readonly showBookedIndicator = input(true, { transform: booleanAttribute });
    readonly showOutsideDays = input(true, { transform: booleanAttribute });
    readonly disableOutsideDays = input(false, { transform: booleanAttribute });
    readonly fixedWeeks = input(false, { transform: booleanAttribute });
    readonly showWeekNumbers = input(false, { transform: booleanAttribute });
    readonly captionLayout = input<UiCalendarCaptionLayout>('label');
    readonly reverseYears = input(false, { transform: booleanAttribute });
    readonly buttonVariant = input<UiButtonVariant>('ghost');
    readonly size = input<UiCalendarSize>('default');
    readonly locale = input('en-US');
    protected readonly effectiveLocale = this.regional.resolve('locale', this.locale, (region) => region.locale);
    readonly firstDayOfWeek = input<UiCalendarFirstDayOfWeek | undefined>(undefined);
    protected readonly effectiveFirstDayOfWeek = this.regional.resolve('firstDayOfWeek', this.firstDayOfWeek, uiWeekday);
    readonly direction = input<'ltr' | 'rtl' | null>(null, { alias: 'dir' });
    readonly calendar = input<CalendarIdentifier>('gregory');

    /**
     * An explicit `timeZone` keeps server and client dates aligned. Otherwise the first render
     * uses UTC, and hydration resolves the browser's time zone. A `Date` in `defaultValue`
     * retains its instant until the calendar can derive the local day. Set `todayValue` for
     * deterministic tests and SSR.
     */
    readonly timeZone = input<string | null>(null);
    protected readonly effectiveTimeZone = this.regional.resolve('timeZone', this.timeZone, (region) => region.timezone);
    readonly todayValue = input<UiCalendarExternalDate>(null);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly readonly = input(false, { transform: booleanAttribute });
    readonly invalid = input(false, { transform: booleanAttribute });
    readonly required = input(false, { transform: booleanAttribute });
    readonly autoFocus = input(false, { transform: booleanAttribute });
    /**
     * The outer control owns reset in a composite field. RangeCalendar and DatePicker disable
     * the nested grid's reset so its microtask cannot restore a value the form just cleared.
     */
    readonly resetOnFormReset = input(true, { transform: booleanAttribute });
    readonly id = input<string | null>(null);
    readonly name = input('');

    /**
     * Uses the Signal Forms field name while preserving an explicit `name` input.
     */
    private readonly nativeFormName = new UiNativeFormName(this.name);
    protected readonly nativeName = this.nativeFormName.value;
    /**
     * Optional accessible name for the group containing all visible months.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    /**
     * Space-separated hint IDs to announce alongside form feedback and the required hint.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });
    readonly labels = input<Partial<UiCalendarLabels>>({});
    readonly showPresets = input(false, { transform: booleanAttribute });
    readonly presets = input<readonly UiCalendarPreset[] | null>(null);
    readonly className = input('', { alias: 'class' });

    private readonly detectedTimeZone = signal('UTC');
    private readonly clock = new Date();
    private readonly cvaDisabled = signal(false);
    private readonly formState = signal<UiFormControlState | null>(null);
    protected readonly controlId = computed(
        () => this.id() ?? this.formState()?.id ?? this.calendarId,
    );
    protected readonly isRequired = computed(
        () => this.required() || this.formState()?.required === true,
    );
    /**
     * A group cannot expose aria-required. Give it a localized hint while the native
     * validation input continues to enforce a complete selection on submission.
     */
    protected readonly requiredHintId = computed(() =>
        this.isRequired() ? `${this.controlId()}-required` : null,
    );
    protected readonly requiredText = computed(() =>
        this.translateUi(
            'ui.calendar.required',
            $localize`:@@ui.calendar.required:Обязательное поле`,
            'Required field',
        ),
    );
    /**
     * Deduplicates descriptions provided directly and through the parent form so each
     * message is announced once.
     */
    protected readonly describedBy = computed(() =>
        mergeIds(this.ariaDescribedBy(), this.formState()?.describedBy, this.requiredHintId()),
    );
    private readonly focusedDate = signal<CalendarDate | null>(null);
    private readonly hoveredDate = signal<CalendarDate | null>(null);
    private focusRender: AfterRenderRef | null = null;
    private hasValueBinding = false;
    private hasWrittenValue = false;
    private initialValue: UiCalendarSelection = null;
    private onChange: ((value: UiCalendarSelection) => void) | null = null;
    private onTouched: (() => void) | null = null;
    protected readonly resolvedZone = computed(() => this.effectiveTimeZone() ?? this.detectedTimeZone());
    private readonly calendarSystem = computed(() => createCalendar(this.calendar()));
    protected readonly selection = computed(() =>
        normalizeCalendarSelection(this.value(), this.mode(), this.resolvedZone()),
    );
    protected readonly isDisabled = computed(
        () => this.disabled() || this.cvaDisabled() || Boolean(this.formState()?.disabled),
    );
    protected readonly isInvalid = computed(
        () => this.invalid() || Boolean(this.formState()?.invalid),
    );
    protected readonly monthCount = computed(() =>
        Number.isFinite(this.numberOfMonths())
            ? Math.min(12, Math.max(1, Math.trunc(this.numberOfMonths())))
            : 1,
    );
    protected readonly navigationStep = computed(() =>
        this.pagedNavigation() ? this.monthCount() : 1,
    );
    protected readonly minimumDate = computed(() => this.asDisplayDate(this.minValue()));
    protected readonly maximumDate = computed(() => this.asDisplayDate(this.maxValue()));
    private readonly navigationStart = computed(
        () => this.asDisplayDate(this.startMonth()) ?? this.minimumDate(),
    );
    private readonly navigationEnd = computed(
        () => this.asDisplayDate(this.endMonth()) ?? this.maximumDate(),
    );
    protected readonly normalizedBookedDates = computed(() =>
        toCalendarDateArray(this.bookedDates(), this.resolvedZone()),
    );
    private readonly bookedKeys = computed(
        () => new Set(this.normalizedBookedDates().map((date) => date.toString())),
    );
    protected readonly normalizedPresets = computed(() =>
        normalizeCalendarPresets(this.presets(), this.resolvedZone()),
    );
    private readonly currentDay = computed(
        () =>
            this.asDisplayDate(this.todayValue()) ??
            toCalendar(
                intlToCalendarDate(fromDate(this.clock, this.resolvedZone())),
                this.calendarSystem(),
            ),
    );

    /**
     * External inputs update the derived month. Manual navigation writes `month` so choosing
     * the second endpoint keeps the current view.
     */
    protected readonly displayMonth = linkedSignal(() => {
        const initial =
            this.asDisplayDate(this.month()) ??
            this.asDisplayDate(getCalendarSelectionStart(this.selection())) ??
            this.asDisplayDate(this.defaultMonth()) ??
            this.currentDay();
        return clampMonth(startOfMonth(initial), this.navigationStart(), this.navigationEnd());
    });
    /**
     * The layout selects a visual label from the same localized day as the full spoken name.
     * Resizing the month never changes the order or accessibility tree of the column headers.
     */
    protected readonly weekdayLabels = computed(() =>
        calendarWeekdays(this.effectiveLocale(), this.effectiveFirstDayOfWeek()),
    );
    protected readonly monthOptions = computed(() =>
        buildMonthOptions(
            this.displayMonth(),
            this.effectiveLocale(),
            this.navigationStart(),
            this.navigationEnd(),
        ),
    );
    protected readonly yearOptions = computed(() => {
        const years = buildYearOptions(
            this.displayMonth(),
            this.navigationStart(),
            this.navigationEnd(),
            this.effectiveLocale(),
        );
        return this.reverseYears() ? years.reverse() : years;
    });
    protected readonly selectedYearKey = computed(() => getCalendarYearKey(this.displayMonth()));
    protected readonly resolvedLabels = computed<UiCalendarLabels>(() => ({
        previousMonth: this.translateUi('ui.calendar.previousMonth', $localize`:@@ui.calendar.previousMonth:Предыдущий месяц`, 'Previous month'),
        nextMonth: this.translateUi('ui.calendar.nextMonth', $localize`:@@ui.calendar.nextMonth:Следующий месяц`, 'Next month'),
        chooseMonth: this.translateUi('ui.calendar.chooseMonth', $localize`:@@ui.calendar.chooseMonth:Выберите месяц`, 'Choose a month'),
        chooseYear: this.translateUi('ui.calendar.chooseYear', $localize`:@@ui.calendar.chooseYear:Выберите год`, 'Choose a year'),
        weekNumber: this.translateUi('ui.calendar.weekNumber', $localize`:@@ui.calendar.weekNumber:Номер недели`, 'Week number'),
        ...this.labels(),
    }));
    protected readonly hostClass = computed(() =>
        cn(
            'inline-block max-w-full rounded-xl bg-background p-3 [--cell-radius:var(--radius-md)]',
            this.size() === 'sm'
                ? '[--cell-size:1.75rem]'
                : this.size() === 'lg'
                  ? '[--cell-size:2.75rem]'
                  : '[--cell-size:2.25rem]',
            this.className(),
        ),
    );

    /**
     * Pointer movement reuses the grid geometry and localized labels. A separate computation
     * applies selection states to the existing cells.
     */
    private readonly baseMonths = computed<UiCalendarMonth[]>(() =>
        Array.from({ length: this.monthCount() }, (_, index) => {
            const date = this.displayMonth().add({ months: index });
            return {
                key: date.toString(),
                date,
                label: formatCalendarDate(date, this.effectiveLocale(), { month: 'long', year: 'numeric' }),
                weeks: buildCalendarWeeks({
                    viewMonth: date,
                    locale: this.effectiveLocale(),
                    firstDayOfWeek: this.effectiveFirstDayOfWeek(),
                    selected: null,
                    minValue: this.minimumDate(),
                    maxValue: this.maximumDate(),
                    bookedDates: this.normalizedBookedDates(),
                    showOutsideDays: this.showOutsideDays(),
                    fixedWeeks: this.fixedWeeks(),
                    isDateUnavailable: this.isDateUnavailable(),
                    todayValue: this.currentDay(),
                    disableOutsideDays: this.disableOutsideDays(),
                }),
            };
        }),
    );
    protected readonly months = computed<UiCalendarMonth[]>(() => {
        const selected = this.selection();
        const range = isCalendarRange(selected) ? selected : null;
        const keys = new Set(
            (Array.isArray(selected)
                ? selected
                : selected instanceof CalendarDate
                  ? [selected]
                  : []
            ).map((date) => date.toString()),
        );
        const hovered = this.hoveredDate();
        const preview =
            range?.start && !range.end && hovered ? buildNextRangeValue(range, hovered) : null;
        return this.baseMonths().map((month) => ({
            ...month,
            weeks: month.weeks.map((week) => ({
                ...week,
                cells: week.cells.map((cell) => ({
                    ...cell,
                    selected:
                        keys.has(cell.key) ||
                        (range
                            ? isDateWithinInclusiveRange(
                                  cell.date,
                                  range.start,
                                  range.end ?? range.start,
                              )
                            : false),
                    rangeStart: Boolean(range?.start && cell.date.compare(range.start) === 0),
                    rangeEnd: Boolean(range?.end && cell.date.compare(range.end) === 0),
                    inRange: Boolean(
                        range?.start &&
                        range.end &&
                        cell.date.compare(range.start) > 0 &&
                        cell.date.compare(range.end) < 0,
                    ),
                    preview: Boolean(
                        preview &&
                        isDateWithinInclusiveRange(cell.date, preview.start, preview.end),
                    ),
                })),
            })),
        }));
    });

    /**
     * Only one date is a Tab stop, even when adjacent months show the same day.
     */
    private readonly tabStop = computed(() => {
        if (this.isDisabled()) {
            return null;
        }
        const cells = this.baseMonths()
            .flatMap((month) => month.weeks.flatMap((week) => week.cells))
            .filter((cell) => cell.visible && !cell.disabled && !cell.outside);
        const preferred = [
            this.focusedDate(),
            getCalendarSelectionStart(this.selection()),
            this.currentDay(),
        ];
        for (const date of preferred) {
            const match = date && cells.find((cell) => cell.date.compare(date) === 0);
            if (match) {
                return match.key;
            }
        }
        return cells[0]?.key ?? null;
    });
    protected readonly canNavigatePrev = computed(
        () =>
            !this.isDisabled() &&
            !this.disableNavigation() &&
            canNavigateToMonth(
                this.displayMonth().subtract({ months: this.navigationStep() }),
                this.navigationStart(),
                this.navigationEnd(),
            ),
    );
    protected readonly canNavigateNext = computed(
        () =>
            !this.isDisabled() &&
            !this.disableNavigation() &&
            canNavigateToMonth(
                this.displayMonth().add({ months: this.navigationStep() }),
                this.navigationStart(),
                this.navigationEnd(),
            ),
    );
    protected readonly formValues = computed(() => {
        const value = this.selection();
        const dates = Array.isArray(value)
            ? value
            : isCalendarRange(value)
              ? [value.start, value.end]
              : [value];
        return dates
            .filter((date): date is CalendarDate => date !== null)
            .map((date) => date.toString());
    });

    /**
     * Native `required` validation accepts only a complete selection, including both ends of a
     * range. The hidden validation input has no name, keeping its internal value out of
     * FormData. Bind the `value` attribute to keep `defaultValue` synchronized for native
     * reset. This input is never edited, and the Angular binding may stay unchanged when the
     * CVA retains the selection.
     */
    protected readonly hasCompleteSelection = computed(() => {
        const value = this.selection();
        return isCalendarRange(value)
            ? value.start !== null && value.end !== null
            : this.formValues().length > 0;
    });

    /**
     * Redirects focus from the validation input to the visible grid. Suppresses the browser
     * message that would point to the hidden input while preserving the form's `touched` state.
     */
    protected onNativeInvalid(event: Event): void {
        event.preventDefault();
        this.touched.set(true);
        this.focus();
    }

    /**
     * Resolves the time zone after browser rendering and cancels pending focus transfers on
     * destruction.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            const release = this.nativeReset.bind(
                () => this.element.closest('form'),
                () => {
                    if (!this.resetOnFormReset() || this.hasWrittenValue) {
                        return;
                    }
                    this.value.set(this.initialValue);
                    this.month.set(null);
                    this.focusedDate.set(null);
                    this.hoveredDate.set(null);
                    this.touched.set(false);
                },
            );
            cleanup(release);
        });
        afterNextRender(() => {
            this.detectedTimeZone.set(getLocalTimeZone());
            if (this.autoFocus()) {
                this.focus();
            }
        });
        this.destroyRef.onDestroy(() => this.focusRender?.destroy());
    }

    /**
     * An explicit `value`, including `null`, overrides `defaultValue`.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.regional.update(changes);
        this.nativeFormName.onChanges(changes);
        if ('value' in changes) {
            this.hasValueBinding = true;
        }
    }

    /**
     * Applies the initial value without changing a form-controlled model. Normalize a `Date` in
     * the SSR time zone first, then reinterpret the same instant in the detected zone after the
     * initial browser render. Earlier user selections and external writes take precedence over
     * `defaultValue`.
     */
    ngOnInit(): void {
        this.nativeFormName.initialize();
        if (!this.hasValueBinding && !this.hasWrittenValue) {
            const defaultValue = this.defaultValue();
            const initialZone = this.resolvedZone();
            const initialSelection = normalizeCalendarSelection(
                defaultValue, this.mode(), initialZone,
            );
            this.value.set(initialSelection);
            const containsInstant =
                defaultValue instanceof Date ||
                (Array.isArray(defaultValue) && defaultValue.some((date) => date instanceof Date));
            if (this.effectiveTimeZone() === null && containsInstant) {
                afterNextRender(
                    () => {
                        if (this.resolvedZone() === initialZone) {
                            return;
                        }
                        const localSelection = normalizeCalendarSelection(
                            defaultValue, this.mode(), this.resolvedZone(),
                        );
                        this.initialValue = localSelection;
                        if (
                            !this.hasValueBinding &&
                            !this.hasWrittenValue &&
                            this.value() === initialSelection
                        ) {
                            this.value.set(localSelection);
                        }
                    },
                    { injector: this.injector },
                );
            }
        }
        this.initialValue = this.selection();
    }

    /**
     * Accepts values from classic Angular Forms without invoking `onChange`.
     */
    writeValue(value: unknown): void {
        this.hasWrittenValue = true;
        this.value.set(normalizeCalendarSelection(value, this.mode(), this.resolvedZone()));
    }

    /**
     * Stores the typed form value change callback.
     */
    registerOnChange(callback: (value: UiCalendarSelection) => void): void {
        this.onChange = callback;
    }

    /**
     * Stores the callback for completed user interactions.
     */
    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    /**
     * Combines form and local disabled states without modifying the `disabled` input.
     */
    setDisabledState(disabled: boolean): void {
        this.cvaDisabled.set(disabled);
    }

    /**
     * Attaches `uiFormControl` metadata to the calendar grid.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formState.set(state);
    }

    /**
     * Selects a day according to the current mode. Programmatic calls also enforce constraints
     * so presets and synthetic events respect `disabled`.
     *
     * @param date Day to add to or remove from the selection.
     */
    selectDate(date: CalendarDate): void {
        if (this.isDisabled() || this.readonly() || this.dateDisabled(date)) {
            return;
        }
        const current = this.selection();
        let next: UiCalendarSelection;
        if (this.mode() === 'range') {
            next = buildNextRangeValue(isCalendarRange(current) ? current : null, date);
            if (next.start && next.end) {
                const maximum = this.maximumSelection();
                const nights =
                    next.end.calendar.toJulianDay(next.end) -
                    next.start.calendar.toJulianDay(next.start);
                if (
                    nights < this.minimumSelection() ||
                    (maximum !== null && nights > maximum) ||
                    (this.excludeDisabled() && this.rangeHasDisabled(next.start, next.end, date))
                ) {
                    next = { start: date, end: null };
                }
            }
        } else if (this.mode() === 'multiple') {
            const values = Array.isArray(current) ? current : [];
            const exists = values.some((entry) => entry.compare(date) === 0);
            if (
                exists &&
                values.length <= Math.max(this.isRequired() ? 1 : 0, this.minimumSelection())
            ) {
                return;
            }
            const maximum = this.maximumSelection();
            if (!exists && maximum !== null && values.length >= maximum) {
                return;
            }
            next = exists ? values.filter((entry) => entry.compare(date) !== 0) : [...values, date];
        } else {
            next =
                current instanceof CalendarDate && current.compare(date) === 0 && !this.isRequired()
                    ? null
                    : date;
        }
        // Pin the visible months before changing the value. Otherwise, `linkedSignal` would
        // move the first grid to the date selected in the second grid.
        if (this.month() === null) {
            this.month.set(this.displayMonth());
        }
        this.value.set(next);
        this.onChange?.(next);
        this.focusedDate.set(date);
        this.hoveredDate.set(null);
        this.keepDateVisible(date);
        // Update the UI immediately and reserve CVA `onTouched` for blur. Calling it here would
        // commit `updateOn: 'blur'` before leaving the calendar and reveal errors on the first
        // selection.
        this.touched.set(true);
        this.dateSelect.emit(date);
    }

    /**
     * Returns focus to the single active date, including from Date Picker.
     */
    focus(options: FocusOptions = { preventScroll: true }): void {
        this.element
            .querySelector<HTMLElement>('button[role="gridcell"][tabindex="0"]')
            ?.focus(options);
    }

    /**
     * Moves by the requested number of months within navigation limits.
     */
    protected navigate(direction: -1 | 1): void {
        if (direction < 0 ? !this.canNavigatePrev() : !this.canNavigateNext()) {
            return;
        }
        this.month.set(this.displayMonth().add({ months: direction * this.navigationStep() }));
    }

    /**
     * Parses a month from the Select string and rejects nonnumeric values.
     */
    protected changeMonth(value: unknown): void {
        if (this.isDisabled() || this.disableNavigation() || typeof value !== 'string') {
            return;
        }
        const month = Number(value);
        if (
            Number.isInteger(month) &&
            month >= 1 &&
            month <= this.displayMonth().calendar.getMonthsInYear(this.displayMonth())
        ) {
            this.month.set(
                clampMonth(
                    this.displayMonth().set({ month, day: 1 }),
                    this.navigationStart(),
                    this.navigationEnd(),
                ),
            );
        }
    }

    /**
     * Clamps the month when changing years so a partial year stays selectable.
     */
    protected changeYear(value: unknown): void {
        if (this.isDisabled() || this.disableNavigation() || typeof value !== 'string') {
            return;
        }
        const option = this.yearOptions().find((candidate) => candidate.value === value);
        if (option) {
            this.month.set(
                clampMonth(
                    this.displayMonth().set({era: option.date.era, year: option.date.year, day: 1}),
                    this.navigationStart(),
                    this.navigationEnd(),
                ),
            );
        }
    }

    /**
     * Appends meaningful template content to the date's name. An empty formatter result
     * preserves the default name.
     *
     * @param cell Prepared calendar cell with a localized date label.
     * @returns Full accessible name for the date and its custom content.
     */
    protected dayAriaLabel(cell: UiCalendarCell): string {
        const defaultLabel = cell.ariaLabel ?? cell.dayLabel ?? String(cell.day);
        const formatter = this.dayTemplate()?.ariaLabel();

        return formatter?.(cell.date, defaultLabel).trim() || defaultLabel;
    }

    /**
     * Checks the Tab stop without scanning the month again.
     */
    protected isDateTabStop(cell: UiCalendarCell): boolean {
        return !cell.outside && cell.key === this.tabStop();
    }

    /**
     * Tracks focus without changing the selection or `touched` state.
     */
    protected onDateFocus(date: CalendarDate): void {
        this.focusedDate.set(date);
    }

    /**
     * Shows a range preview for mouse and pen input only.
     */
    protected onDateHover(event: PointerEvent, date: CalendarDate): void {
        if (event.pointerType !== 'touch' && this.mode() === 'range' && !this.dateDisabled(date)) {
            this.hoveredDate.set(date);
        }
    }

    /**
     * Clears the preview when the pointer leaves the calendar.
     */
    protected clearPreview(): void {
        this.hoveredDate.set(null);
    }

    /**
     * Arrows move by day or week, Home and End jump to week boundaries, Page Up and Page Down
     * change months, and Shift with either key changes years. IME input and system shortcuts
     * pass through. Let a keyboard move reveal the target day when only part of the week
     * fits. Replayed keys use the same date arithmetic without cancelling the original dispatch.
     * Direct calls to `focus()` keep their default scroll behavior.
     */
    protected onDateKeydown(event: KeyboardEvent, date: CalendarDate): void {
        if (
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            this.isDisabled()
        ) {
            return;
        }
        const rtl =
            this.direction() === 'rtl' ||
            this.element.ownerDocument.defaultView?.getComputedStyle(this.element).direction ===
                'rtl';
        let target: CalendarDate;
        switch (event.key) {
            case 'ArrowLeft':
                target = date.add({ days: rtl ? 1 : -1 });
                break;
            case 'ArrowRight':
                target = date.add({ days: rtl ? -1 : 1 });
                break;
            case 'ArrowUp':
                target = date.subtract({ days: 7 });
                break;
            case 'ArrowDown':
                target = date.add({ days: 7 });
                break;
            case 'Home':
                target = startOfWeek(date, this.effectiveLocale(), this.effectiveFirstDayOfWeek());
                break;
            case 'End':
                target = endOfWeek(date, this.effectiveLocale(), this.effectiveFirstDayOfWeek());
                break;
            case 'PageUp':
                target = date.subtract(event.shiftKey ? { years: 1 } : { months: 1 });
                break;
            case 'PageDown':
                target = date.add(event.shiftKey ? { years: 1 } : { months: 1 });
                break;
            default:
                return;
        }
        preventUiDefault(event);
        const step = target.compare(date) < 0 ? -1 : 1;
        const available = this.findAvailableDate(target, step);
        if (!available) {
            return;
        }
        if (this.disableNavigation() && !this.dateIsVisible(available)) {
            return;
        }
        this.focusedDate.set(available);
        this.keepDateVisible(available);
        this.focusRender?.destroy();
        this.focusRender = afterNextRender(() => this.focus({ preventScroll: false }), {
            injector: this.injector,
        });
    }

    /**
     * Marks the field as touched when focus leaves the entire calendar.
     */
    protected onFocusOut(event: FocusEvent): void {
        if (!isDomNode(event.relatedTarget) || !this.element.contains(event.relatedTarget)) {
            this.markTouched();
        }
    }

    /**
     * Converts the input to the calendar system of the current view.
     */
    private asDisplayDate(value: unknown): CalendarDate | null {
        const date = toCalendarDate(value, this.resolvedZone());
        return date ? toCalendar(date, this.calendarSystem()) : null;
    }

    /**
     * Rejects out-of-bounds dates before calling the custom filter. Keyboard search skips
     * bookings but stops at a date boundary.
     *
     * @param date Day to check.
     * @returns Whether the date falls outside the inclusive bounds.
     */
    private outsideDateBounds(date: CalendarDate): boolean {
        const minimum = this.minimumDate();
        const maximum = this.maximumDate();
        return (
            (minimum !== null && date.compare(minimum) < 0) ||
            (maximum !== null && date.compare(maximum) > 0)
        );
    }

    /**
     * Checks a date within the allowed period. A booking index hit skips the application
     * filter.
     *
     * @param date Day that passed the bounds check.
     * @returns Whether the date is booked or blocked by the application.
     */
    private dateUnavailable(date: CalendarDate): boolean {
        return this.bookedKeys().has(date.toString()) || Boolean(this.isDateUnavailable()?.(date));
    }

    /**
     * Applies all constraints when selecting a date or hovering over a cell.
     *
     * @param date Candidate date.
     * @returns Whether this day is unavailable for selection.
     */
    private dateDisabled(date: CalendarDate): boolean {
        return this.outsideDateBounds(date) || this.dateUnavailable(date);
    }

    /**
     * Bounds the search for an available day to prevent infinite loops when every day is
     * disabled. Date bounds are checked before the custom filter.
     *
     * @param initial First date targeted by keyboard navigation.
     * @param step Signed step in days for subsequent checks.
     * @returns Nearest available day, or `null` at the search limit.
     */
    private findAvailableDate(initial: CalendarDate, step: -1 | 1): CalendarDate | null {
        let date = initial;
        for (let attempts = 0; attempts < 3660; attempts += 1) {
            if (
                this.outsideDateBounds(date) ||
                !canNavigateToMonth(date, this.navigationStart(), this.navigationEnd())
            ) {
                return null;
            }
            if (!this.dateUnavailable(date)) {
                return date;
            }
            date = date.add({ days: step });
        }
        return null;
    }

    /**
     * Revalidates the earlier endpoint and intervening days because the rules may have changed
     * since the first selection. Avoids calling the filter again for the newly selected day.
     *
     * @param start First day in chronological order.
     * @param end Last day, inclusive.
     * @param selected Previously checked endpoint, which can be either end of the range.
     * @returns Whether the range contains any unavailable day.
     */
    private rangeHasDisabled(
        start: CalendarDate,
        end: CalendarDate,
        selected: CalendarDate,
    ): boolean {
        if (start.compare(end) === 0) {
            return false;
        }
        const previous = selected.compare(start) === 0 ? end : start;
        if (this.dateDisabled(previous)) {
            return true;
        }
        if (
            this.normalizedBookedDates().some(
                (date) => date.compare(start) > 0 && date.compare(end) < 0,
            )
        ) {
            return true;
        }
        const unavailable = this.isDateUnavailable();
        if (!unavailable) {
            return false;
        }
        for (
            let date = start.add({ days: 1 });
            date.compare(end) < 0;
            date = date.add({ days: 1 })
        ) {
            if (unavailable(date)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Checks membership in the displayed months, excluding duplicate spillover dates.
     */
    private dateIsVisible(date: CalendarDate): boolean {
        return (
            date.compare(this.displayMonth()) >= 0 &&
            date.compare(this.displayMonth().add({ months: this.monthCount() })) < 0
        );
    }

    /**
     * Shifts the window only when the date leaves the visible months.
     */
    private keepDateVisible(date: CalendarDate): void {
        if (!this.dateIsVisible(date)) {
            this.month.set(startOfMonth(date));
        }
    }

    /**
     * Normalizes the minimum number of selected days or nights.
     */
    private minimumSelection(): number {
        return Number.isFinite(this.minSelection())
            ? Math.max(0, Math.trunc(this.minSelection()))
            : 0;
    }

    /**
     * An omitted maximum leaves the selection unlimited. Ignore `NaN` and `Infinity`.
     */
    private maximumSelection(): number | null {
        const maximum = this.maxSelection();
        return maximum !== null && Number.isFinite(maximum)
            ? Math.max(this.minimumSelection(), Math.trunc(maximum))
            : null;
    }

    /**
     * Keeps the touched state in sync across Signal Forms and the classic CVA.
     */
    private markTouched(): void {
        this.touched.set(true);
        this.onTouched?.();
        this.touch.emit();
    }
}
