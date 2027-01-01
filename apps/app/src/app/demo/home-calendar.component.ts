import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CalendarDate, getLocalTimeZone, today } from '@internationalized/date';
import { UiCalendarComponent } from '@ui/components/calendar';

/**
 * Defers the calendar grid and date calculations until the card opens. The initial month
 * follows the visitor's time zone. Scrolling away and back preserves the selected day.
 */
@Component({
    selector: 'iex-home-calendar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiCalendarComponent],
    host: { class: 'grid w-full min-w-0 grid-cols-1 place-items-center' },
    template: `
        <ui-calendar
            locale="en-US"
            firstDayOfWeek="mon"
            [showOutsideDays]="false"
            [defaultValue]="date"
            [defaultMonth]="month"
            class="max-w-full bg-transparent p-0"
            aria-label="Choose a day in the demo calendar"
        />
    `,
})
export class HomeCalendarComponent {
    protected readonly month = today(getLocalTimeZone());
    protected readonly date = new CalendarDate(this.month.year, this.month.month, 20);
}
