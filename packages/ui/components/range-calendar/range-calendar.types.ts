import { CalendarDate } from '@internationalized/date';

/**
 * Selected calendar date range.
 */
export interface UiRangeCalendarRange {
    /**
     * Start date of the range.
     */
    start: CalendarDate | null;

    /**
     * End date of the range.
     */
    end: CalendarDate | null;
}

/**
 * Day cell in a range calendar month.
 */
export interface UiRangeCalendarCell {
    /**
     * Unique identifier for the cell.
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
     * Whether the day belongs to the displayed month.
     */
    isOutsideMonth: boolean;

    /**
     * Whether the day is unavailable for selection.
     */
    isDisabled: boolean;

    /**
     * Whether this date is today.
     */
    isToday: boolean;

    /**
     * Whether this day starts the range.
     */
    isRangeStart: boolean;

    /**
     * Whether this day ends the range.
     */
    isRangeEnd: boolean;

    /**
     * Whether this day falls within the completed range.
     */
    isInRange: boolean;

    /**
     * Whether this day falls within the current hover preview.
     */
    isPreviewInRange: boolean;

    /**
     * Whether this is the active cell.
     */
    isFocused: boolean;
}

/**
 * Calendar month view model.
 */
export interface UiRangeCalendarMonth {
    /**
     * Stable month key.
     */
    key: string;

    /**
     * First day of the month.
     */
    monthStart: CalendarDate;

    /**
     * Display label for the month.
     */
    label: string;

    /**
     * Weeks displayed in the month grid.
     */
    weeks: UiRangeCalendarCell[][];
}
