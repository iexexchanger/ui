import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { FieldExamplesComponent } from '../../pages/field-examples.component';

/**
 * Owns the Field examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-field-detailed-examples',
    imports: [ExampleCardComponent, FieldExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="field-examples"
            class="example-card-host--wide"
            title="Field"
            description="Connect labels, hints, and validation errors to a profile form with Signal Forms."
            packageName="@ui/components/field"
        >
            <iex-field-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldDetailedExamplesComponent {}
