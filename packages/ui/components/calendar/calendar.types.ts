import type { DateValue } from '@internationalized/date';
import { CalendarDate } from '@internationalized/date';

/**
 * Calendar header layout.
 *
 * `buttons` shows the month and year as text. `month-and-year` provides selectors for both.
 * Both layouts include previous and next buttons.
 */
export type UiCalendarLayout = 'buttons' | 'month-and-year';

/**
 * Calendar size.
 *
 * Cells measure 28 px for `sm`, 36 px for `default` or `md`, and 44 px for `lg`.
 */
export type UiCalendarSize = 'default' | 'sm' | 'md' | 'lg';

/**
 * First day of the week.
 */
export type UiCalendarFirstDayOfWeek = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

/**
 * Structural representation of a date-like object.
 *
 * Provides a fallback when duplicate copies of `@internationalized/date` make classes with
 * private fields nominally incompatible.
 */
export type UiCalendarStructDate = {
    year: number;
    month: number;
    day: number;
};

/**
 * External input type for a single-date calendar.
 */
export type UiCalendarExternalDate = CalendarDate | Date | DateValue | UiCalendarStructDate | string | null;

/**
 * Single-date calendar value.
 */
export type UiCalendarValue = CalendarDate | null;

/**
 * Selection mode. One grid supports a single date, multiple individual dates, or a continuous
 * range.
 */
export type UiCalendarMode = 'single' | 'multiple' | 'range';

/**
 * The Calendar value shape depends on `mode`. `CalendarDate` stores a day without a time or UTC
 * offset.
 */
export type UiCalendarSelection = UiCalendarValue | CalendarDate[] | UiCalendarRangeValue;

/**
 * Month caption or compact month and year selectors. Legacy `layout="month-and-year"` remains
 * shorthand for `dropdown`.
 */
export type UiCalendarCaptionLayout = 'label' | 'dropdown' | 'dropdown-months' | 'dropdown-years';

/**
 * Action labels are localized independently of date formatting.
 */
export interface UiCalendarLabels {
    readonly previousMonth: string;
    readonly nextMonth: string;
    readonly chooseMonth: string;
    readonly chooseYear: string;
    readonly weekNumber: string;
}

/**
 * Day template context for prices, events, or extra labels. The calendar button retains
 * semantics and keyboard handling.
 */
export interface UiCalendarDayContext {
    readonly $implicit: CalendarDate;
    readonly cell: UiCalendarCell;
}

/**
 * Adds custom template content to the day's accessible name.
 *
 * @param date Calendar date of the cell without a time or time zone.
 * @param defaultLabel Full localized date label to preserve.
 * @returns Date label with the displayed price, event, or other meaningful text.
 */
export type UiCalendarDayAriaLabelFormatter = (date: CalendarDate, defaultLabel: string) => string;

/**
 * Prepared month model shared by all selection modes.
 */
export interface UiCalendarMonth {
    readonly key: string;
    readonly date: CalendarDate;
    readonly label: string;
    readonly weeks: UiCalendarWeek[];
}

/**
 * Date range value.
 */
export interface UiCalendarRangeValue {
    start: CalendarDate | null;
    end: CalendarDate | null;
}

/**
 * Preset for a single-date calendar.
 */
export interface UiCalendarPreset {
    label: string;
    value: UiCalendarExternalDate;
}

/**
 * Preset for a date range calendar.
 */
export interface UiCalendarRangePreset {
    label: string;
    value: {
        start: UiCalendarExternalDate;
        end: UiCalendarExternalDate;
    };
}

/**
 * Calendar cell.
 */
export interface UiCalendarCell {
    /**
     * Unique cell key.
     */
    key: string;

    /**
     * Date represented by the cell.
     */
    date: CalendarDate;

    /**
     * Day of the month.
     */
    day: number;

    /**
     * Whether the date belongs to an adjacent month.
     */
    outside: boolean;

    /**
     * Whether the date is unavailable.
     */
    disabled: boolean;

    /**
     * Whether the date is booked.
     */
    booked: boolean;

    /**
     * Whether the date is selected.
     */
    selected: boolean;

    /**
     * Whether the date is today.
     */
    today: boolean;

    /**
     * Whether the date falls inside the range.
     */
    inRange?: boolean;

    /**
     * Whether the date starts the range.
     */
    rangeStart?: boolean;

    /**
     * Whether the date ends the range.
     */
    rangeEnd?: boolean;

    /**
     * Whether to display the cell.
     */
    visible: boolean;

    /**
     * The grid computes labels once for the template to reuse.
     */
    ariaLabel?: string;
    dayLabel?: string;

    /**
     * Range preview before the second date is confirmed.
     */
    preview?: boolean;
}

/**
 * One calendar week.
 */
export interface UiCalendarWeek {
    /**
     * Unique week key.
     */
    key: string;

    /**
     * Week number.
     */
    weekNumber: number;

    /**
     * Cells in the week.
     */
    cells: UiCalendarCell[];
}
