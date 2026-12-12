import { DatePickerExamplesComponent } from '../../pages/date-picker-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Date Picker examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-date-picker-detailed-examples',
    imports: [ExampleCardComponent, DatePickerExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="date-picker-examples"
            class="example-card-host--wide"
            title="Date Picker"
            description="Choose a date range, set a time, or type a phrase like next Friday."
            packageName="@ui/components/date-picker"
        >
            <iex-date-picker-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatePickerDetailedExamplesComponent {}
