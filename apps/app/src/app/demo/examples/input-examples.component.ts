import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { InputExamplesComponent } from '../../pages/input-examples.component';

/**
 * Owns the Input examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-input-detailed-examples',
    imports: [ExampleCardComponent, InputExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="input-examples"
            class="example-card-host--wide"
            title="Input"
            description="Try native input types, clear a field, or validate a contact form."
            packageName="@ui/components/input"
        >
            <iex-input-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputDetailedExamplesComponent {}
