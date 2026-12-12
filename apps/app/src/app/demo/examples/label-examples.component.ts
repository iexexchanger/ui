import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { LabelExamplesComponent } from '../../pages/label-examples.component';

/**
 * Owns the Label examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-label-detailed-examples',
    imports: [ExampleCardComponent, LabelExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="label-examples"
            class="example-card-host--wide"
            title="Label"
            description="Click a label to focus its field or toggle a checkbox. Compare disabled controls."
            packageName="@ui/components/label"
        >
            <iex-label-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabelDetailedExamplesComponent {}
