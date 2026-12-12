import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { CalendarDate } from '@internationalized/date';
import { UiRangeCalendarComponent, type UiRangeCalendarRange } from '@ui/components/range-calendar';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Range Calendar examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-range-calendar-detailed-examples',
    imports: [ExampleCardComponent, UiRangeCalendarComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Range Calendar"
            description="Pick a start and end date across two months. Both values use CalendarDate."
            packageName="@ui/components/range-calendar"
        >
            <ui-range-calendar ariaLabel="Demo range" [numberOfMonths]="2" [(value)]="rangeValue" />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RangeCalendarDetailedExamplesComponent {
    protected readonly rangeValue = signal<UiRangeCalendarRange | null>({
        start: new CalendarDate(2026, 6, 20),
        end: new CalendarDate(2026, 6, 27),
    });
}
