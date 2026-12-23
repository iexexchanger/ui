import { CalendarDate } from '@internationalized/date';
import type { UiDateParserContext } from './date-picker.types';
import { parseDatePickerInput } from './date-picker.utils';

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
 * Aborted requests skip the numeric fast path as well as dictionary loading.
 * Loads natural language parsing only when explicitly requested. Reads calendar components instead
 * of a local Date so the server, browser, and chosen time zone agree on the requested day.
 */
export async function parseNaturalDate(
    text: string,
    context: UiDateParserContext,
): Promise<CalendarDate | null> {
    if (context.signal.aborted) {
        return null;
    }
    const numeric = parseDatePickerInput(text, context);
    if (numeric) {
        return numeric;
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
    parserReference.setFullYear(
        absoluteDay.getUTCFullYear(),
        absoluteDay.getUTCMonth(),
        absoluteDay.getUTCDate(),
    );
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
    return year !== null && month !== null && day !== null
        ? new CalendarDate(year, month, day)
        : null;
}
