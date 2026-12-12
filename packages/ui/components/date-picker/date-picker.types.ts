import type { CalendarDate } from '@internationalized/date';

/**
 * Parsing context. A custom parser can use the abort signal to cancel work when the text changes or
 * the component is destroyed.
 */
export interface UiDateParserContext {
    readonly locale: string;
    readonly timeZone: string;
    readonly referenceDate: CalendarDate;
    readonly signal: AbortSignal;
}

/**
 * Returns a calendar day without a time or offset. A null result and a thrown error both indicate
 * invalid input.
 */
export type UiDateParser = (
    text: string,
    context: UiDateParserContext,
) => CalendarDate | null | Promise<CalendarDate | null>;
