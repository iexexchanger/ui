import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { RadioGroupExamplesComponent } from '../../pages/radio-group-examples.component';

/**
 * Owns the Radio Group examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-radio-group-detailed-examples',
    imports: [ExampleCardComponent, RadioGroupExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="radio-group-examples"
            class="example-card-host--wide"
            title="Radio Group"
            description="Choose one option from a set using native radio inputs and clickable labels."
            packageName="@ui/components/radio-group"
        >
            <iex-radio-group-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RadioGroupDetailedExamplesComponent {}
