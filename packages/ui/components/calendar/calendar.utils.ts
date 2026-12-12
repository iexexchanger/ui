import {
    CalendarDate,
    type DateValue,
    endOfMonth,
    endOfYear,
    endOfWeek,
    fromDate,
    startOfMonth,
    startOfYear,
    startOfWeek,
    today,
    parseDate,
    toCalendarDate as intlToCalendarDate,
    toCalendar,
} from '@internationalized/date';
import type {
    UiCalendarFirstDayOfWeek,
    UiCalendarPreset,
    UiCalendarRangePreset,
    UiCalendarRangeValue,
    UiCalendarStructDate,
    UiCalendarWeek,
    UiCalendarSelection,
    UiCalendarMode,
} from './calendar.types';

/**
 * Checks the date structure independently of the installed package instance. `CalendarDate`,
 * `CalendarDateTime`, and `ZonedDateTime` all expose a calendar and date fields.
 */
export function isDateValueLike(value: unknown): value is DateValue {
    return (
        isCalendarDayLike(value) &&
        'calendar' in value &&
        'era' in value &&
        'toDate' in value &&
        typeof value.toDate === 'function'
    );
}

/**
 * Rejects incomplete objects, fractions, `NaN`, and `Infinity` before normalization.
 */
export function isCalendarDayLike(value: unknown): value is UiCalendarStructDate {
    return (
        typeof value === 'object' &&
        value !== null &&
        'year' in value &&
        Number.isInteger(value.year) &&
        'month' in value &&
        Number.isInteger(value.month) &&
        'day' in value &&
        Number.isInteger(value.day)
    );
}

/**
 * Converts external values to a calendar day. `CalendarDate` retains its calendar system. Only
 * a `Date` representing an instant is converted to `timeZone`. Invalid dates and strings return
 * `null` to avoid render-time exceptions.
 */
export function toCalendarDate(value: unknown, timeZone = 'UTC'): CalendarDate | null {
    try {
        if (typeof value === 'string') {
            return parseDate(value);
        }
        if (value instanceof Date) {
            return Number.isFinite(value.getTime()) ? intlToCalendarDate(fromDate(value, timeZone)) : null;
        }
        if (isDateValueLike(value)) {
            return intlToCalendarDate(value);
        }
        if (isCalendarDayLike(value)) {
            const date = new CalendarDate(value.year, value.month, value.day);
            return date.year === value.year && date.month === value.month && date.day === value.day
                ? date
                : null;
        }
    } catch {
        return null;
    }
    return null;
}

/**
 * Normalizes dates and removes duplicate days in one pass.
 */
export function toCalendarDateArray(
    values: readonly unknown[] | null | undefined,
    timeZone = 'UTC',
): CalendarDate[] {
    const dates = new Map<string, CalendarDate>();
    for (const value of values ?? []) {
        const date = toCalendarDate(value, timeZone);
        if (date) {
            dates.set(date.toString(), date);
        }
    }
    return [...dates.values()];
}

/**
 * Checks the range shape before reading `start` and `end` from a form value.
 */
export function isCalendarRange(value: unknown): value is UiCalendarRangeValue {
    return typeof value === 'object' && value !== null && 'start' in value && 'end' in value;
}

/**
 * Normalizes the value for its selection mode, preserving incomplete ranges, ordering reversed
 * endpoints, and rejecting unrelated objects.
 */
export function normalizeCalendarSelection(
    value: unknown,
    mode: UiCalendarMode,
    timeZone = 'UTC',
): UiCalendarSelection {
    if (mode === 'multiple') {
        return toCalendarDateArray(Array.isArray(value) ? value : [], timeZone);
    }
    if (mode === 'range') {
        if (!isCalendarRange(value)) {
            return null;
        }
        const start = toCalendarDate(value.start, timeZone);
        const end = toCalendarDate(value.end, timeZone);
        if (!start) {
            return null;
        }
        return end && end.compare(start) < 0 ? { start: end, end: start } : { start, end };
    }
    return toCalendarDate(value, timeZone);
}

/**
 * Returns the anchor for the first visible month and initial focus.
 */
export function getCalendarSelectionStart(value: UiCalendarSelection): CalendarDate | null {
    if (Array.isArray(value)) {
        return value[0] ?? null;
    }
    return isCalendarRange(value) ? value.start : value;
}

/**
 * Resolves presets to dates and discards invalid entries.
 */
export function normalizeCalendarPresets(
    presets: readonly UiCalendarPreset[] | null | undefined,
    timeZone = 'UTC',
): Array<{ label: string; value: CalendarDate }> {
    return (presets ?? []).flatMap((preset) => {
        const value = toCalendarDate(preset.value, timeZone);
        return value ? [{ label: preset.label, value }] : [];
    });
}

/**
 * Builds complete preset ranges, ordering reversed endpoints as needed.
 */
export function normalizeRangeCalendarPresets(
    presets: readonly UiCalendarRangePreset[] | null | undefined,
): Array<{ label: string; value: UiCalendarRangeValue }> {
    return (presets ?? []).flatMap((preset) => {
        const value = normalizeCalendarSelection(preset.value, 'range');
        return isCalendarRange(value) && value.start && value.end ? [{ label: preset.label, value }] : [];
    });
}

/**
 * Returns today's calendar date in the specified time zone.
 */
export function getTodayCalendarDate(timeZone = 'UTC'): CalendarDate {
    return today(timeZone);
}

/**
 * Formats the date in UTC so daylight saving and the host time zone cannot shift the day. Uses
 * the date's own calendar system.
 */
export function formatCalendarDate(
    date: CalendarDate,
    locale: string,
    options: Intl.DateTimeFormatOptions,
): string {
    return new Intl.DateTimeFormat(locale, {
        calendar: date.calendar.identifier,
        ...options,
        timeZone: 'UTC',
    }).format(date.toDate('UTC'));
}

/**
 * Compares days across calendar systems.
 */
export function isSameDayValue(a: CalendarDate | null, b: CalendarDate | null): boolean {
    return a !== null && b !== null && a.compare(b) === 0;
}

/**
 * Compares month, year, era, and calendar. Matching numbers alone do not identify the same
 * month across systems.
 */
export function isSameMonthValue(a: CalendarDate, b: CalendarDate): boolean {
    return (
        a.calendar.identifier === b.calendar.identifier &&
        // A Japanese era can change midmonth, as on January 8, 1989. Using the absolute start
        // of the month preserves the entire month and distinguishes BC from AD.
        startOfMonth(a).compare(startOfMonth(b)) === 0
    );
}

/**
 * Checks whether a date belongs to a completed range, including either endpoint.
 */
export function isDateWithinInclusiveRange(
    date: CalendarDate,
    start: CalendarDate | null,
    end: CalendarDate | null,
): boolean {
    return start !== null && end !== null && date.compare(start) >= 0 && date.compare(end) <= 0;
}

/**
 * Limits navigation to the first and last available months.
 */
export function clampMonth(
    candidate: CalendarDate,
    minValue: CalendarDate | null,
    maxValue: CalendarDate | null,
): CalendarDate {
    const month = startOfMonth(candidate);
    if (minValue && month.compare(startOfMonth(minValue)) < 0) {
        return startOfMonth(minValue);
    }
    if (maxValue && month.compare(startOfMonth(maxValue)) > 0) {
        return startOfMonth(maxValue);
    }
    return month;
}

/**
 * Checks month availability for a navigation button or dropdown.
 */
export function canNavigateToMonth(
    candidate: CalendarDate,
    minValue: CalendarDate | null,
    maxValue: CalendarDate | null,
): boolean {
    const month = startOfMonth(candidate);
    return (
        (!minValue || month.compare(startOfMonth(minValue)) >= 0) &&
        (!maxValue || month.compare(startOfMonth(maxValue)) <= 0)
    );
}

/**
 * Checks day constraints. The public API still accepts an array for compatibility, while grid
 * construction uses a prebuilt booking index.
 */
export function isCalendarDateDisabled(
    date: CalendarDate,
    minValue: CalendarDate | null,
    maxValue: CalendarDate | null,
    bookedDates: readonly CalendarDate[],
    isDateUnavailable: ((date: CalendarDate) => boolean) | null | undefined,
): boolean {
    return Boolean(
        (minValue && date.compare(minValue) < 0) ||
            (maxValue && date.compare(maxValue) > 0) ||
            bookedDates.some((booked) => booked.compare(date) === 0) ||
            isDateUnavailable?.(date),
    );
}

/**
 * Builds seven weekday headings in locale order. When a locale returns a full name for
 * `weekday: 'short'`, use the narrow form in compact cells. Keep the full name for assistive
 * technology and tooltips.
 */
export function buildWeekdayLabels(
    locale: string,
    firstDayOfWeek: UiCalendarFirstDayOfWeek | undefined,
): Array<{ key: string; label: string; fullLabel: string }> {
    const base = startOfWeek(new CalendarDate(2024, 1, 1), locale, firstDayOfWeek);
    const short = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
    const narrow = new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' });
    const full = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
    return Array.from({ length: 7 }, (_, index) => {
        const date = base.add({ days: index }).toDate('UTC');
        const abbreviation = short.format(date);
        return {
            key: String(index),
            label: Array.from(abbreviation).length > 3 ? narrow.format(date) : abbreviation,
            fullLabel: full.format(date),
        };
    });
}

/**
 * Labels the months of the selected calendar year, including a thirteenth month if present. All
 * labels share one locale formatter.
 */
export function buildMonthOptions(
    viewMonth: CalendarDate,
    locale: string,
    minValue: CalendarDate | null,
    maxValue: CalendarDate | null,
): Array<{ value: number; label: string; disabled: boolean }> {
    const formatter = new Intl.DateTimeFormat(locale, {
        calendar: viewMonth.calendar.identifier,
        month: 'short',
        timeZone: 'UTC',
    });
    return Array.from({ length: viewMonth.calendar.getMonthsInYear(viewMonth) }, (_, index) => {
        const date = viewMonth.set({ month: index + 1, day: 1 });
        return {
            value: index + 1,
            label: formatter.format(date.toDate('UTC')),
            disabled: !canNavigateToMonth(date, minValue, maxValue),
        };
    });
}

/**
 * Builds a bounded list of years. A year is available when at least one month overlaps the
 * allowed period. Reuse formatters with and without an era for the given calendar and locale
 * within each call.
 */
export function buildYearOptions(
    viewMonth: CalendarDate,
    minValue: CalendarDate | null,
    maxValue: CalendarDate | null,
    locale = 'en-US',
): Array<{ value: string; label: string; disabled: boolean; date: CalendarDate }> {
    const minimum = minValue ? toCalendar(minValue, viewMonth.calendar) : null;
    const maximum = maxValue ? toCalendar(maxValue, viewMonth.calendar) : null;
    const start = startOfYear(minimum ?? viewMonth.subtract({years: 100}));
    const end = endOfYear(maximum ?? viewMonth.add({years: 20}));
    const options = new Map<string, {value: string; label: string; disabled: boolean; date: CalendarDate}>();
    const multipleEras = viewMonth.calendar.getEras().length > 1;
    const yearFormat: Intl.DateTimeFormatOptions = {
        calendar: viewMonth.calendar.identifier,
        year: 'numeric',
        timeZone: 'UTC',
    };
    const yearFormatter = new Intl.DateTimeFormat(locale, yearFormat);
    let eraFormatter: Intl.DateTimeFormat | undefined;
    // Year numbers do not sort across eras. Heisei 31 precedes Reiwa 1. Keep the existing
    // traversal cap of 1,001 calendar years.
    let date = start;
    for (let index = 0; index <= 1000 && date.compare(end) <= 0; index++) {
        // Include both entries when the era changes midyear, as in 2019. The date library
        // resolves the year boundaries across the transition.
        const first = minimum && date.compare(minimum) < 0 ? minimum : date;
        const last = endOfYear(date);
        for (const candidate of [first, maximum && last.compare(maximum) > 0 ? maximum : last]) {
            const value = getCalendarYearKey(candidate);
            if (options.has(value)) continue;
            let formatter = yearFormatter;
            if (multipleEras && !(candidate.calendar.identifier === 'gregory' && candidate.era === 'AD')) {
                eraFormatter ??= new Intl.DateTimeFormat(locale, { ...yearFormat, era: 'short' });
                formatter = eraFormatter;
            }
            options.set(value, {
                value,
                label: formatter.format(candidate.toDate('UTC')),
                disabled: false,
                date: candidate,
            });
        }
        // At the calendar's upper limit, adding a year returns the same day.
        const next = date.add({ years: 1 });
        if (next.compare(date) <= 0) break;
        date = next;
    }
    return [...options.values()];
}

/** Preserve numeric values for Gregorian AD years and assign a unique key to other eras. */
export function getCalendarYearKey(date: CalendarDate): string {
    return date.calendar.getEras().length > 1 && !(date.calendar.identifier === 'gregory' && date.era === 'AD')
        ? `${date.era}:${date.year}`
        : String(date.year);
}

/**
 * Computes the ISO week number in UTC to keep day differences independent of daylight saving
 * changes.
 */
export function getIsoWeekNumber(date: CalendarDate): number {
    const jsDate = date.toDate('UTC');
    jsDate.setUTCDate(jsDate.getUTCDate() + 4 - (jsDate.getUTCDay() || 7));
    const yearStart = new Date(0);
    yearStart.setUTCFullYear(jsDate.getUTCFullYear(), 0, 1);
    yearStart.setUTCHours(0, 0, 0, 0);
    return Math.ceil(((jsDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/**
 * Counts the full weeks needed to display the selected month.
 */
export function calculateVisibleCellCount(
    viewMonth: CalendarDate,
    locale: string,
    firstDayOfWeek: UiCalendarFirstDayOfWeek | undefined,
): number {
    const start = startOfWeek(startOfMonth(viewMonth), locale, firstDayOfWeek);
    const end = endOfWeek(endOfMonth(viewMonth), locale, firstDayOfWeek);
    return end.calendar.toJulianDay(end) - start.calendar.toJulianDay(start) + 1;
}

/**
 * Builds month geometry in one pass. Index bookings once and reuse the formatter and today's
 * date across all cells.
 */
export function buildCalendarWeeks(params: {
    viewMonth: CalendarDate;
    locale: string;
    firstDayOfWeek: UiCalendarFirstDayOfWeek | undefined;
    selected: CalendarDate | null;
    minValue: CalendarDate | null;
    maxValue: CalendarDate | null;
    bookedDates: readonly CalendarDate[];
    showOutsideDays: boolean;
    fixedWeeks: boolean;
    isDateUnavailable: ((date: CalendarDate) => boolean) | null | undefined;
    todayValue?: CalendarDate;
    disableOutsideDays?: boolean;
}): UiCalendarWeek[] {
    const start = startOfWeek(startOfMonth(params.viewMonth), params.locale, params.firstDayOfWeek);
    const count = params.fixedWeeks
        ? 42
        : calculateVisibleCellCount(params.viewMonth, params.locale, params.firstDayOfWeek);
    const booked = new Set(params.bookedDates.map((date) => date.toString()));
    const currentDay = params.todayValue ?? getTodayCalendarDate();
    const dateFormatter = new Intl.DateTimeFormat(params.locale, {
        dateStyle: 'full',
        calendar: params.viewMonth.calendar.identifier,
        timeZone: 'UTC',
    });
    const numberFormatter = new Intl.NumberFormat(params.locale);
    const weeks: UiCalendarWeek[] = [];
    for (let index = 0; index < count; index += 7) {
        const weekStart = start.add({ days: index });
        weeks.push({
            key: weekStart.toString(),
            weekNumber: getIsoWeekNumber(weekStart),
            cells: Array.from({ length: 7 }, (_, offset) => {
                const date = weekStart.add({ days: offset });
                const outside = !isSameMonthValue(date, params.viewMonth);
                const isBooked = booked.has(date.toString());
                return {
                    key: date.toString(),
                    date,
                    day: date.day,
                    dayLabel: numberFormatter.format(date.day),
                    ariaLabel: dateFormatter.format(date.toDate('UTC')),
                    outside,
                    visible: params.showOutsideDays || !outside,
                    booked: isBooked,
                    disabled: Boolean(
                        isBooked ||
                            (params.disableOutsideDays && outside) ||
                            (params.minValue && date.compare(params.minValue) < 0) ||
                            (params.maxValue && date.compare(params.maxValue) > 0) ||
                            params.isDateUnavailable?.(date),
                    ),
                    selected: isSameDayValue(params.selected, date),
                    today: isSameDayValue(currentDay, date),
                };
            }),
        });
    }
    return weeks;
}

/**
 * Completes the range with ordered endpoints or starts a new range after a completed selection.
 */
export function buildNextRangeValue(
    current: UiCalendarRangeValue | null,
    clicked: CalendarDate,
): UiCalendarRangeValue {
    if (!current?.start || current.end) {
        return { start: clicked, end: null };
    }
    return clicked.compare(current.start) < 0
        ? { start: clicked, end: current.start }
        : { start: current.start, end: clicked };
}
