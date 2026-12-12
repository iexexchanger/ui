import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { CheckboxExamplesComponent } from '../../pages/checkbox-examples.component';

/**
 * Owns the Checkbox examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-checkbox-detailed-examples',
    imports: [ExampleCardComponent, CheckboxExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="checkbox-examples"
            class="example-card-host--wide"
            title="Checkbox"
            description="Select individual rows and watch the header checkbox reflect a partial selection."
            packageName="@ui/components/checkbox"
        >
            <iex-checkbox-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckboxDetailedExamplesComponent {}
