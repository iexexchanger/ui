import { CalendarExamplesComponent } from '../../pages/calendar-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Calendar examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-calendar-detailed-examples',
    imports: [ExampleCardComponent, CalendarExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="calendar-examples"
            class="example-card-host--wide"
            title="Calendar"
            description="Pick one date, several dates, or a range. Compare prices right on the calendar."
            packageName="@ui/components/calendar"
        >
            <iex-calendar-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarDetailedExamplesComponent {}
