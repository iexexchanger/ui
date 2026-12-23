import type { CalendarDate } from '@internationalized/date';
import { toCalendarDate } from '../calendar/calendar.utils';
import type { UiDateParserContext } from './date-picker.types';

/**
 * Parses ISO dates or numeric dates in the current locale's field order, including local digits.
 * Avoids `Date.parse` heuristics that assume US ordering or roll February 31 into March.
 */
export function parseDatePickerInput(text: string, context: UiDateParserContext): CalendarDate | null {
    const trimmed = text.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        return toCalendarDate(trimmed);
    }
    const numbers = new Intl.NumberFormat(context.locale, { useGrouping: false });
    let normalized = trimmed;
    for (let index = 0; index <= 9; index += 1) {
        normalized = normalized.replaceAll(numbers.format(index), String(index));
    }
    normalized = normalized.replace(/[\u200e\u200f\u061c]/g, '');
    if (!/^\d{1,4}[./\s-]+\d{1,2}[./\s-]+\d{1,4}$/.test(normalized)) {
        return null;
    }
    const values = normalized.split(/[./\s-]+/).map(Number);
    const parts = new Intl.DateTimeFormat(context.locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'UTC',
        calendar: 'gregory',
    })
        .formatToParts(new Date(Date.UTC(2024, 10, 23)))
        .filter((part) => part.type === 'year' || part.type === 'month' || part.type === 'day');
    const components = new Map(parts.map((part, index) => [part.type, values[index]]));
    const year = components.get('year');
    const month = components.get('month');
    const day = components.get('day');
    return year !== undefined && year >= 100 && month !== undefined && day !== undefined
        ? toCalendarDate({ year, month, day })
        : null;
}
