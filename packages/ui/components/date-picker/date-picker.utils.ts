import { CalendarDate } from '@internationalized/date';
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

/**
 * Selects a dictionary entry point. Literal imports let the bundler split languages into separate
 * requests without a dynamic path.
 *
 * @param locale Input language, including the region.
 * @returns The matching dictionary or English for unsupported locales.
 */
function loadDateParser(locale: string): Promise<Pick<typeof import('chrono-node/en'), 'parse'>> {
    switch (locale.toLowerCase().split('-')[0]) {
        case 'ru':
            return import('chrono-node/ru');
        case 'de':
            return import('chrono-node/de');
        case 'fr':
            return import('chrono-node/fr');
        case 'es':
            return import('chrono-node/es');
        case 'ja':
            return import('chrono-node/ja');
        default:
            return import('chrono-node/en');
    }
}

/**
 * Loads natural language parsing only when explicitly requested. Reads calendar components instead
 * of a local Date so the server, browser, and chosen time zone agree on the requested day.
 */
export async function parseNaturalDate(
    text: string,
    context: UiDateParserContext,
): Promise<CalendarDate | null> {
    const numeric = parseDatePickerInput(text, context);
    if (numeric) {
        return numeric;
    }
    if (context.signal.aborted) {
        return null;
    }
    const parser = await loadDateParser(context.locale);
    if (context.signal.aborted) {
        return null;
    }
    const reference = context.referenceDate;
    // Chrono expects a Gregorian Date, while `referenceDate` may be a Hebrew, Persian, or Japanese
    // CalendarDate. Read the absolute day in UTC and construct local noon to keep the process time
    // zone from shifting the reference date.
    const absoluteDay = reference.toDate('UTC');
    const parserReference = new Date(0);
    parserReference.setFullYear(absoluteDay.getUTCFullYear(), absoluteDay.getUTCMonth(), absoluteDay.getUTCDate());
    parserReference.setHours(12, 0, 0, 0);
    const results = parser.parse(text, parserReference, {
        forwardDate: true,
    });
    const result = results[0]?.start;
    if (!result) {
        return null;
    }
    const year = result.get('year');
    const month = result.get('month');
    const day = result.get('day');
    return year !== null && month !== null && day !== null ? new CalendarDate(year, month, day) : null;
}
