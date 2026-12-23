import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { CalendarDate } from '@internationalized/date';
import {
    UiDatePickerComponent,
    UiDateTimeRangeComponent,
    parseNaturalDate,
    type UiConfirmedRange,
} from '@ui/components/date-picker';
import type { UiCalendarSelection } from '@ui/components/calendar';
import { UiButtonComponent } from '@ui/components/button';
import type { UiInputSize } from '@ui/components/input';

/**
 * Combines date, range, and time selection with text entry. The form examples display typed
 * calendar days directly. The range example resolves repeated wall times before confirmation.
 */
@Component({
    selector: 'iex-date-picker-examples',
    imports: [
        UiDatePickerComponent,
        UiDateTimeRangeComponent,
        UiButtonComponent,
        FormField,
        ReactiveFormsModule,
    ],
    template: `
        <div class="grid min-w-0 gap-8 md:grid-cols-2 xl:grid-cols-3">
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Date selection</h3>
                <ui-date-picker
                    locale="en-US"
                    [(value)]="single"
                    aria-label="Meeting date"
                    clearable
                />
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Range</h3>
                <ui-date-picker
                    locale="en-US"
                    mode="range"
                    [(value)]="range"
                    [defaultMonth]="month"
                    aria-label="Travel dates"
                    clearable
                />
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Date of birth</h3>
                <ui-date-picker
                    locale="en-US"
                    captionLayout="dropdown"
                    [startMonth]="birthStart"
                    [endMonth]="month"
                    [maxValue]="month"
                    placeholder="Date of birth"
                    aria-label="Date of birth"
                />
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Keyboard input</h3>
                <ui-date-picker
                    locale="en-US"
                    editable
                    clearable
                    [defaultMonth]="month"
                    placeholder="MM/DD/YYYY"
                    aria-label="Manual date entry"
                />
                <p class="text-xs text-muted-foreground">
                    For example, 09/23/2026. Press Enter to confirm.
                </p>
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Date and time</h3>
                <ui-date-picker
                    locale="en-US"
                    showTime
                    time="10:30"
                    [defaultMonth]="month"
                    aria-label="Call date and time"
                />
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Natural language</h3>
                <ui-date-picker
                    locale="en-US"
                    editable
                    [parser]="naturalParser"
                    placeholder="Tomorrow or on Friday"
                    aria-label="Natural language dates"
                />
                <p class="text-xs text-muted-foreground">
                    The parser loads when you first confirm a text value.
                </p>
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Signal Forms</h3>
                <ui-date-picker
                    locale="en-US"
                    [formField]="signalForm.date"
                    aria-label="Date in a signal form"
                    clearable
                />
                <p class="text-xs text-muted-foreground">
                    {{ signalForm.date().valid() ? 'Date selected' : 'A date is required' }}
                </p>
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Reactive Forms</h3>
                <ui-date-picker
                    locale="en-US"
                    [formControl]="control"
                    aria-label="Date in a reactive form"
                />
                <button
                    uiButton
                    type="button"
                    variant="outline"
                    size="sm"
                    (click)="control.reset()"
                >
                    Reset
                </button>
            </section>
            <section class="min-w-0 space-y-3" dir="rtl">
                <h3 class="text-sm font-medium">اختيار التاريخ</h3>
                <ui-date-picker
                    locale="ar-SA"
                    calendar="islamic-umalqura"
                    dir="rtl"
                    placeholder="اختر التاريخ"
                    aria-label="التاريخ"
                />
            </section>
            <section class="min-w-0 space-y-3 md:col-span-2 xl:col-span-3">
                <h3 class="text-sm font-medium">Sizes</h3>
                <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                    @for (size of sizes; track size) {
                        <ui-date-picker
                            locale="en-US"
                            [size]="size"
                            [placeholder]="size"
                            [aria-label]="'Date, size ' + size"
                        />
                    }
                </div>
            </section>
            <section class="grid min-w-0 gap-3 md:col-span-2 xl:col-span-3">
                <h3 class="text-sm font-medium">Review a time range</h3>
                <p class="text-sm text-muted-foreground">
                    The clock moves back on November 1 in New York. Choose which 1:30 AM to use.
                </p>
                <ui-date-time-range
                    class="max-w-sm"
                    [labels]="rangeLabels"
                    timeZone="America/New_York"
                    [start]="foldDay"
                    [end]="foldDay"
                    startTime="01:30"
                    endTime="03:00"
                    (confirmed)="confirmed.set($event)"
                />
                @if (confirmed(); as result) {
                    <p class="break-all text-sm" role="status">
                        Confirmed range: {{ result.start }} – {{ result.end }}
                    </p>
                }
            </section>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatePickerExamplesComponent {
    protected readonly foldDay = new CalendarDate(2026, 11, 1);
    protected readonly confirmed = signal<UiConfirmedRange | null>(null);
    protected readonly rangeLabels = {
        start: 'Start',
        end: 'End',
        date: 'date',
        time: 'time',
        review: 'Review range',
        confirm: 'Confirm range',
        repeated: 'This time occurs twice. Choose a UTC instant.',
        skipped: 'The clock skips this time. Choose another time.',
        invalid: 'Check the time zone and local time.',
        reversed: 'The end must be on or after the start.',
    };
    protected readonly single = signal<UiCalendarSelection>(new CalendarDate(2026, 9, 9));
    protected readonly range = signal<UiCalendarSelection>(null);
    protected readonly month = new CalendarDate(2026, 9, 1);
    protected readonly birthStart = new CalendarDate(1920, 1, 1);
    protected readonly naturalParser = parseNaturalDate;
    protected readonly control = new FormControl<UiCalendarSelection>(
        new CalendarDate(2026, 9, 12),
    );
    protected readonly formModel = signal<{ date: UiCalendarSelection }>({ date: null });
    protected readonly signalForm = form(this.formModel, (schema) => required(schema.date));
    protected readonly sizes: readonly UiInputSize[] = ['xs', 'sm', 'default', 'lg', 'xl'];
}
