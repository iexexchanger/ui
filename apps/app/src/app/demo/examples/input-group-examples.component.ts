import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { InputGroupExamplesComponent } from '../../pages/input-group-examples.component';

/**
 * Owns the Input Group examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-input-group-detailed-examples',
    imports: [ExampleCardComponent, InputGroupExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="input-group-examples"
            class="example-card-host--wide"
            title="Input Group"
            description="Add icons, text, or buttons beside an input or above and below a multiline field."
            packageName="@ui/components/input-group"
        >
            <iex-input-group-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputGroupDetailedExamplesComponent {}
