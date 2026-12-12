import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { CalendarDate, getDayOfWeek } from '@internationalized/date';
import { UiCalendarComponent, UiCalendarDayDirective } from '@ui/components/calendar';
import type { UiCalendarSelection, UiCalendarLabels } from '@ui/components/calendar';
import { UiButtonComponent } from '@ui/components/button';

/**
 * Demonstrates calendar arithmetic, selection modes, and custom cells. A fixed month makes
 * states comparable across runs. Daily prices retain text contrast in adjacent-month cells.
 */
@Component({
    selector: 'iex-calendar-examples',
    imports: [UiCalendarComponent, UiCalendarDayDirective, UiButtonComponent],
    template: `
        <div [class.dark]="dark()" class="min-w-0 rounded-lg bg-background p-2 text-foreground">
            <div
                class="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] gap-8"
            >
                <section class="min-w-0 space-y-3 col-span-full">
                    <h3 class="text-sm font-medium">Calendar sizes</h3>
                    <div class="flex min-w-0 flex-wrap items-start gap-6">
                        @for (size of sizes; track size) {
                            <div class="min-w-0 max-w-full space-y-2">
                                <p class="text-xs text-muted-foreground">
                                    {{
                                        size === 'sm'
                                            ? 'Compact · 28 px'
                                            : size === 'lg'
                                              ? 'Large · 44 px'
                                              : 'Standard · 36 px'
                                    }}
                                </p>
                                <ui-calendar
                                    [size]="size"
                                    [defaultMonth]="month"
                                    locale="en-US"
                                    [labels]="labels"
                                    class="border"
                                    [aria-label]="'Calendar size: ' + size"
                                />
                            </div>
                        }
                    </div>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Single date</h3>
                    <ui-calendar
                        [(value)]="single"
                        [defaultMonth]="month"
                        locale="en-US"
                        [labels]="labels"
                        class="border"
                        aria-label="Single calendar"
                    />
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Multiple dates</h3>
                    <ui-calendar
                        mode="multiple"
                        [(value)]="multiple"
                        [maxSelection]="3"
                        [defaultMonth]="month"
                        locale="en-US"
                        [labels]="labels"
                        class="border"
                        aria-label="Multiple dates"
                    />
                    <p class="text-xs text-muted-foreground">
                        Select up to three individual dates.
                    </p>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Month, year and week numbers</h3>
                    <ui-calendar
                        captionLayout="dropdown"
                        [defaultMonth]="month"
                        showWeekNumbers
                        locale="en-US"
                        [labels]="labels"
                        class="border"
                        aria-label="Calendar with year selection"
                    />
                </section>
                <section class="min-w-0 space-y-3 col-span-full">
                    <h3 class="text-sm font-medium">Range across two months</h3>
                    <ui-calendar
                        mode="range"
                        [(value)]="range"
                        [numberOfMonths]="2"
                        [defaultMonth]="month"
                        locale="en-US"
                        [labels]="labels"
                        class="border"
                        aria-label="Date range"
                    />
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Unavailable dates</h3>
                    <ui-calendar
                        [defaultMonth]="month"
                        [minValue]="month"
                        [maxValue]="maximum"
                        [isDateUnavailable]="weekend"
                        [bookedDates]="booked"
                        locale="en-US"
                        [labels]="labels"
                        class="border"
                        aria-label="Booking calendar"
                    />
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Presets</h3>
                    <ui-calendar
                        [defaultMonth]="month"
                        [showPresets]="true"
                        [presets]="presets"
                        locale="en-US"
                        [labels]="labels"
                        class="border"
                        aria-label="Calendar with presets"
                    />
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Custom day cell</h3>
                    <ui-calendar
                        size="lg"
                        [defaultMonth]="month"
                        locale="en-US"
                        [labels]="labels"
                        class="border"
                        aria-label="Daily prices"
                    >
                        <ng-template
                            uiCalendarDay
                            [ariaLabel]="formatPriceDayLabel"
                            let-date
                            let-cell="cell"
                        >
                            <span class="flex flex-col items-center gap-0.5">
                                <span>{{ cell.dayLabel + ' ' }}</span>
                                <span class="text-[9px]">{{ price(date) }} ₽</span>
                            </span>
                        </ng-template>
                    </ui-calendar>
                </section>
                <section class="min-w-0 space-y-3" dir="rtl">
                    <h3 class="text-sm font-medium">الهجري</h3>
                    <ui-calendar
                        calendar="islamic-umalqura"
                        locale="ar-SA"
                        dir="rtl"
                        [defaultMonth]="month"
                        class="border"
                        aria-label="التقويم الهجري"
                    />
                </section>
                <section class="min-w-0 space-y-3" dir="rtl">
                    <h3 class="text-sm font-medium">تقویم فارسی</h3>
                    <ui-calendar
                        calendar="persian"
                        locale="fa-IR"
                        dir="rtl"
                        captionLayout="dropdown"
                        [defaultMonth]="month"
                        class="border"
                        aria-label="تقویم فارسی"
                    />
                </section>
            </div>
            <button
                uiButton
                type="button"
                variant="outline"
                class="mt-6"
                (click)="dark.update(toggle)"
            >
                Toggle calendar theme
            </button>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarExamplesComponent {
    protected readonly sizes = ['sm', 'default', 'lg'] as const;
    protected readonly month = new CalendarDate(2026, 9, 1);
    protected readonly maximum = new CalendarDate(2026, 9, 25);
    protected readonly single = signal<UiCalendarSelection>(new CalendarDate(2026, 9, 9));
    protected readonly multiple = signal<UiCalendarSelection>([
        new CalendarDate(2026, 9, 8),
        new CalendarDate(2026, 9, 12),
    ]);
    protected readonly range = signal<UiCalendarSelection>({
        start: new CalendarDate(2026, 9, 9),
        end: new CalendarDate(2026, 9, 14),
    });
    protected readonly booked = [new CalendarDate(2026, 9, 16), new CalendarDate(2026, 9, 17)];
    protected readonly presets = [
        { label: 'September 9', value: new CalendarDate(2026, 9, 9) },
        { label: 'In one week', value: new CalendarDate(2026, 9, 16) },
    ];
    protected readonly labels: UiCalendarLabels = {
        previousMonth: 'Previous month',
        nextMonth: 'Next month',
        chooseMonth: 'Choose a month',
        chooseYear: 'Choose a year',
        weekNumber: 'Week',
    };
    protected readonly dark = signal(false);

    /**
     * Keeps the visible day and price together in the cell's accessible name. The full
     * localized date adds context for screen readers.
     *
     * @param date Calendar date used to calculate the price in rubles.
     * @param defaultLabel Full localized date label supplied by the calendar.
     * @returns Accessible name with the visible text intact and the full date for context.
     */
    protected readonly formatPriceDayLabel = (date: CalendarDate, defaultLabel: string): string =>
        `${date.day} ${this.price(date)} ₽, ${defaultLabel}`;

    /**
     * Disables weekends using calendar arithmetic without creating Date objects.
     */
    protected readonly weekend = (date: CalendarDate): boolean =>
        [0, 6].includes(getDayOfWeek(date, 'en-US'));

    /**
     * Returns a repeatable sample price for the cell.
     */
    protected price(date: CalendarDate): number {
        return 90 + date.day * 3;
    }

    /**
     * Toggles the theme within the example.
     */
    protected readonly toggle = (value: boolean): boolean => !value;
}
