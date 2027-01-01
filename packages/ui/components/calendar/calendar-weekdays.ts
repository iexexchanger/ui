import { CalendarDate, startOfWeek } from '@internationalized/date';

import type { UiCalendarFirstDayOfWeek } from './calendar.types';

/**
 * Supplies both visual widths before layout so the browser can switch headings without
 * measuring cells or replacing nodes during hydration. The full name stays available to
 * assistive technology even when two weekdays share the same narrow form.
 *
 * @param locale Locale used to format all three names.
 * @param firstDayOfWeek Optional start of the week, otherwise resolved from the locale.
 * @returns One set of localized names per day, in display order.
 */
export function calendarWeekdays(
    locale: string,
    firstDayOfWeek: UiCalendarFirstDayOfWeek | undefined,
): Array<{ key: string; label: string; narrowLabel: string; fullLabel: string }> {
    const base = startOfWeek(new CalendarDate(2024, 1, 1), locale, firstDayOfWeek);
    const short = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
    const narrow = new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' });
    const full = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
    return Array.from({ length: 7 }, (_, index) => {
        const date = base.add({ days: index }).toDate('UTC');
        const abbreviation = short.format(date);
        const narrowLabel = narrow.format(date);
        return {
            key: String(index),
            label: Array.from(abbreviation).length > 3 ? narrowLabel : abbreviation,
            narrowLabel,
            fullLabel: full.format(date),
        };
    });
}
