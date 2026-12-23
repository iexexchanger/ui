import { parseDate, parseDateTime, toCalendarDateTime, toZoned } from '@internationalized/date';

/**
 * Date-only values intentionally carry no time zone offset. For clock times a repeated wall time
 * requires a choice, while a skipped wall time must be corrected in the editor.
 */
export type UiRangeEndpoint =
    | { readonly kind: 'date'; readonly date: string }
    | { readonly kind: 'instant'; readonly instant: string }
    | { readonly kind: 'ambiguous'; readonly earlier: string; readonly later: string }
    | { readonly kind: 'empty' | 'invalid' | 'skipped' };

/**
 * Resolves a Gregorian day and a local time in an explicit IANA zone. Both sides of a possible
 * offset transition are round-tripped to distinguish a gap from a repeated clock reading.
 * @param date ISO calendar day.
 * @param time A local HH:mm string, or null to preserve a date-only value.
 * @param zone Required time zone for clock readings.
 * @returns An ISO day, a UTC instant, both possible instants, or a validation reason.
 */
export function resolveRangeEndpoint(
    date: string,
    time: string | null,
    zone: string,
): UiRangeEndpoint {
    if (!date || time === '') return { kind: 'empty' };
    try {
        if (time === null) return { kind: 'date', date: parseDate(date).toString() };
        if (!zone || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { kind: 'invalid' };
        const local = parseDateTime(date + 'T' + time);
        const first = toZoned(local, zone, 'earlier');
        const last = toZoned(local, zone, 'later');
        if (
            toCalendarDateTime(first).toString() !== local.toString() ||
            toCalendarDateTime(last).toString() !== local.toString()
        ) {
            return { kind: 'skipped' };
        }
        const earlier = first.toDate().toISOString();
        const later = last.toDate().toISOString();
        if (earlier !== later) return { kind: 'ambiguous', earlier, later };
        return { kind: 'instant', instant: earlier };
    } catch {
        return { kind: 'invalid' };
    }
}
