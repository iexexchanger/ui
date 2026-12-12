import { CalendarDate, endOfMonth, startOfMonth } from '@internationalized/date';

import type { UiRangeCalendarRange } from './range-calendar.types';

/**
 * Compares two calendar dates.
 *
 * @param left First date.
 * @param right Second date.
 * @returns −1 if the first date is earlier, 0 if equal, or 1 if later.
 */
export function compareCalendarDate(left: CalendarDate, right: CalendarDate): number {
    // Year and month numbers only make sense within a calendar and era. `compare` uses absolute
    // days, allowing Gregorian and Hebrew dates to represent the same day while distinguishing 1 BC
    // from 1 AD.
    return Math.sign(left.compare(right));
}

/**
 * Checks whether two dates represent the same day.
 *
 * @param left First date.
 * @param right Second date.
 * @returns `true` for matching dates.
 */
export function isSameCalendarDate(left: CalendarDate | null, right: CalendarDate | null): boolean {
    if (!left || !right) {
        return false;
    }

    return compareCalendarDate(left, right) === 0;
}

/**
 * Compares the months containing two dates.
 *
 * @param left First date.
 * @param right Second date.
 * @returns `true` when both dates fall in the same month.
 */
export function isSameCalendarMonth(left: CalendarDate, right: CalendarDate): boolean {
    return (
        left.calendar.identifier === right.calendar.identifier &&
        // An era can change midmonth. Compare month boundaries as absolute days to distinguish
        // identical month numbers in BC and AD.
        startOfMonth(left).compare(startOfMonth(right)) === 0
    );
}

/**
 * Creates a date key.
 *
 * @param date Date to identify.
 * @returns Stable string key.
 */
export function getCalendarDateKey(date: CalendarDate): string {
    // `toString` gives the ISO date for the absolute day. This preserves existing Gregorian keys
    // and avoids collisions across calendars or eras.
    return date.toString();
}

/**
 * Finds the start of the containing month.
 *
 * @param date Reference date.
 * @returns The first day of that month.
 */
export function getMonthStart(date: CalendarDate): CalendarDate {
    return startOfMonth(date);
}

/**
 * Finds the end of the containing month.
 *
 * @param date Any date in the month.
 * @returns The last day of the month.
 */
export function getMonthEnd(date: CalendarDate): CalendarDate {
    return endOfMonth(date);
}

/**
 * Swaps the endpoints when `end` precedes `start`.
 *
 * @param range Original date range.
 * @returns Range in chronological order.
 */
export function normalizeRange(range: UiRangeCalendarRange | null): UiRangeCalendarRange | null {
    if (!range) {
        return null;
    }

    const start = range.start ?? null;
    const end = range.end ?? null;

    if (!start && !end) {
        return {
            start: null,
            end: null,
        };
    }

    if (!start || !end) {
        return {
            start,
            end,
        };
    }

    if (compareCalendarDate(end, start) < 0) {
        return {
            start: end,
            end: start,
        };
    }

    return {
        start,
        end,
    };
}

/**
 * Checks membership in a completed range.
 *
 * @param date Date to check.
 * @param range Selected range.
 * @returns `true` if the date falls within the range.
 */
export function isDateInRange(date: CalendarDate, range: UiRangeCalendarRange | null): boolean {
    if (!range?.start || !range?.end) {
        return false;
    }

    return compareCalendarDate(date, range.start) >= 0 && compareCalendarDate(date, range.end) <= 0;
}

/**
 * Checks membership in the hover preview.
 *
 * @param date Date to check.
 * @param start First selected date.
 * @param hovered Date under the pointer.
 * @returns `true` if the preview includes the date.
 */
export function isDateInPreviewRange(
    date: CalendarDate,
    start: CalendarDate | null,
    hovered: CalendarDate | null,
): boolean {
    if (!start || !hovered) {
        return false;
    }

    const normalized = normalizeRange({
        start,
        end: hovered,
    });

    if (!normalized?.start || !normalized.end) {
        return false;
    }

    return (
        compareCalendarDate(date, normalized.start) >= 0 &&
        compareCalendarDate(date, normalized.end) <= 0
    );
}

export { clampNumber as clamp } from '../../utils/number';
