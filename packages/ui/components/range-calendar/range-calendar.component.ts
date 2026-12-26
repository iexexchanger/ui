import { uiLabel, UiRegionBindings } from '../../utils/locale';
import { UiNativeFormName } from '../../utils/native-form-name';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    LOCALE_ID,
    afterRenderEffect,
    booleanAttribute,
    computed,
    forwardRef,
    inject,
    input,
    model,
    output,
    signal,
    viewChild,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';
import type { CalendarDate, CalendarIdentifier } from '@internationalized/date';
import { UiCalendarComponent } from '../calendar/calendar.component';
import { isCalendarRange, normalizeCalendarSelection } from '../calendar/calendar.utils';
import type {
    UiCalendarCaptionLayout,
    UiCalendarExternalDate,
    UiCalendarFirstDayOfWeek,
    UiCalendarLabels,
    UiCalendarSelection,
    UiCalendarSize,
} from '../calendar/calendar.types';
import type { UiRangeCalendarRange } from './range-calendar.types';
import { isDomNode } from '../../utils';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';

const weekDays: readonly UiCalendarFirstDayOfWeek[] = [
    'sun',
    'mon',
    'tue',
    'wed',
    'thu',
    'fri',
    'sat',
];

/**
 * Range calendar entry point with a range-specific form value. Reuses Calendar's grid, date
 * arithmetic, accessibility, and navigation so fixes apply to both single-date and range selection.
 */
@Component({
    selector: 'ui-range-calendar',
    imports: [UiCalendarComponent],
    template: `
        <ui-calendar
            mode="range"
            [value]="value()"
            [resetOnFormReset]="false"
            (valueChange)="updateValue($event)"
            [numberOfMonths]="numberOfMonths()"
            [firstDayOfWeek]="weekStart()"
            [showOutsideDays]="!disableDaysOutsideCurrentView()"
            [fixedWeeks]="fixedWeeks()"
            [minValue]="minValue()"
            [maxValue]="maxValue()"
            [disabled]="disabled() || cvaDisabled()"
            [readonly]="readonly()"
            [invalid]="invalid()"
            [required]="required()"
            [isDateUnavailable]="isDateUnavailable()"
            [timeZone]="effectiveTimeZone()"
            [locale]="effectiveLocale()"
            [aria-label]="localizedAriaLabel()"
            [id]="id()"
            [name]="nativeName()"
            [dir]="direction()"
            [aria-describedby]="ariaDescribedBy()"
            [captionLayout]="captionLayout()"
            [size]="size()"
            [calendar]="calendar()"
            [showWeekNumbers]="showWeekNumbers()"
            [bookedDates]="bookedDates()"
            [minSelection]="minSelection()"
            [maxSelection]="maxSelection()"
            [excludeDisabled]="excludeDisabled()"
            [defaultMonth]="defaultMonth()"
            [startMonth]="startMonth()"
            [endMonth]="endMonth()"
            [autoFocus]="autoFocus()"
            [pagedNavigation]="pagedNavigation()"
            [labels]="labels()"
            [class]="className()"
            (dateSelect)="touched.set(true)"
        >
            <ng-content />
        </ui-calendar>
    `,
    host: {
        'data-slot': 'range-calendar',
        '[attr.id]': 'null',
        '(focusout)': 'onFocusOut($event)',
    },
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiRangeCalendarComponent),
            multi: true,
        },
        {
            provide: UI_FORM_CONTROL_BRIDGE,
            useExisting: forwardRef(() => UiRangeCalendarComponent),
        },
    ],
    exportAs: 'uiRangeCalendar',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiRangeCalendarComponent
    implements
        OnInit,
        OnChanges,
        ControlValueAccessor,
        FormValueControl<UiRangeCalendarRange | null>,
        UiFormControlBridge
{
    private readonly regional = new UiRegionBindings();
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly calendarComponent = viewChild(UiCalendarComponent);
    private readonly formState = signal<UiFormControlState | null>(null);
    private hasWrittenValue = false;
    private initialValue: UiRangeCalendarRange | null = null;
    readonly value = model<UiRangeCalendarRange | null>(null);
    readonly touched = model(false);
    readonly touch = output<void>();
    readonly id = input<string | null>(null);
    readonly name = input('');

    /**
     * Resolves the internal field name for Signal Forms while honoring an explicit `name`.
     */
    private readonly nativeFormName = new UiNativeFormName(this.name);
    protected readonly nativeName = this.nativeFormName.value;
    readonly direction = input<'ltr' | 'rtl' | null>(null, { alias: 'dir' });
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });
    readonly numberOfMonths = input(2);
    readonly firstDayOfWeek = input(1);
    protected readonly effectiveFirstDayOfWeek = this.regional.resolve('firstDayOfWeek', this.firstDayOfWeek, (region) => region.firstDayOfWeek);
    readonly disableDaysOutsideCurrentView = input(false, { transform: booleanAttribute });
    readonly fixedWeeks = input(false, { transform: booleanAttribute });
    readonly minValue = input<CalendarDate | null>(null);
    readonly maxValue = input<CalendarDate | null>(null);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly readonly = input(false, { transform: booleanAttribute });
    readonly required = input(false, { transform: booleanAttribute });
    readonly invalid = input(false, { transform: booleanAttribute });
    readonly isDateUnavailable = input<((date: CalendarDate) => boolean) | null>(null);
    readonly timeZone = input<string | null>(null);
    protected readonly effectiveTimeZone = this.regional.resolve('timeZone', this.timeZone, (region) => region.timezone);
    readonly locale = input(inject(LOCALE_ID));
    protected readonly effectiveLocale = this.regional.resolve('locale', this.locale, (region) => region.locale);
    /**
     * Passes the localized range name to the nested Calendar's accessible group. Override it to
     * identify the dates' purpose in the form.
     */
    readonly ariaLabel = input($localize`:@@ui.rangeCalendar.ariaLabel:Диапазон дат`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.rangeCalendar.ariaLabel', 'Date range');
    readonly calendar = input<CalendarIdentifier>('gregory');
    readonly captionLayout = input<UiCalendarCaptionLayout>('label');
    readonly size = input<UiCalendarSize>('default');
    readonly showWeekNumbers = input(false, { transform: booleanAttribute });
    readonly bookedDates = input<readonly UiCalendarExternalDate[]>([]);
    readonly minSelection = input(0);
    readonly maxSelection = input<number | null>(null);
    readonly excludeDisabled = input(false, { transform: booleanAttribute });
    readonly defaultMonth = input<UiCalendarExternalDate>(null);
    readonly startMonth = input<UiCalendarExternalDate>(null);
    readonly endMonth = input<UiCalendarExternalDate>(null);
    readonly autoFocus = input(false, { transform: booleanAttribute });
    readonly pagedNavigation = input(false, { transform: booleanAttribute });
    readonly labels = input<Partial<UiCalendarLabels>>({});
    readonly className = input('', { alias: 'class' });
    protected readonly cvaDisabled = signal(false);
    protected readonly weekStart = computed(() => weekDays[this.effectiveFirstDayOfWeek()] ?? 'mon');
    private onChange: ((value: UiRangeCalendarRange | null) => void) | null = null;
    private onTouched: (() => void) | null = null;

    /**
     * Forwards form metadata to the grid and handles the range's single reset. The outer control
     * owns event cancellation and deferred cleanup.
     */
    constructor() {
        // RangeCalendar owns the range value while Calendar supplies the grid. Send metadata and
        // resets to that explicit owner. The DOM fallback incorrectly targeted the first month
        // navigation button.
        afterRenderEffect(() => {
            this.calendarComponent()?.setUiFormControlState(this.formState());
        });
        afterRenderEffect((cleanup) => {
            const release = this.nativeReset.bind(
                () => this.element.closest('form'),
                () => {
                    if (this.hasWrittenValue) {
                        return;
                    }
                    this.value.set(this.initialValue);
                    this.touched.set(false);
                },
            );
            cleanup(release);
        });
    }

    /**
     * Preserves an explicit name binding, including an empty string to omit the field from
     * `FormData`.
     *
     * @param changes Public inputs changed on this control.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.regional.update(changes);
        this.nativeFormName.onChanges(changes);
    }

    /**
     * Binds the native form name and captures the normalized initial range.
     */
    ngOnInit(): void {
        this.nativeFormName.initialize();
        const normalized = normalizeCalendarSelection(
            this.value(),
            'range',
            this.effectiveTimeZone() ?? 'UTC',
        );
        this.initialValue = isCalendarRange(normalized) ? normalized : null;
    }

    /**
     * Normalizes form input while keeping partially selected ranges.
     */
    writeValue(value: unknown): void {
        this.hasWrittenValue = true;
        const normalized = normalizeCalendarSelection(value, 'range', this.effectiveTimeZone() ?? 'UTC');
        this.value.set(isCalendarRange(normalized) ? normalized : null);
    }

    /**
     * Stores the typed range change handler.
     */
    registerOnChange(callback: (value: UiRangeCalendarRange | null) => void): void {
        this.onChange = callback;
    }

    /**
     * Stores the touched callback for classic Angular Forms.
     */
    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    /**
     * Combines form disablement with the local `disabled` input.
     */
    setDisabledState(disabled: boolean): void {
        this.cvaDisabled.set(disabled);
    }

    /** Associates the label and errors with the nested Calendar's group of days. */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formState.set(state);
    }

    /**
     * Focuses the selected day or the first available day in the range.
     */
    focus(options: FocusOptions = { preventScroll: true }): void {
        this.element.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')?.focus(options);
    }

    /**
     * Narrows the shared Calendar value before notifying range consumers.
     */
    protected updateValue(value: UiCalendarSelection): void {
        const range = isCalendarRange(value) ? value : null;
        this.value.set(range);
        this.onChange?.(range);
    }

    /**
     * Updates Signal Forms and CVA when focus leaves the entire control.
     */
    protected markTouched(): void {
        this.touched.set(true);
        this.onTouched?.();
        this.touch.emit();
    }

    /**
     * Moving between days must not mark the field touched prematurely.
     */
    protected onFocusOut(event: FocusEvent): void {
        if (!isDomNode(event.relatedTarget) || !this.element.contains(event.relatedTarget)) {
            this.markTouched();
        }
    }
}
