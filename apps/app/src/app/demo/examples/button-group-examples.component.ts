import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { ButtonGroupExamplesComponent } from '../../pages/button-group-examples.component';

/**
 * Owns the Button Group examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-button-group-detailed-examples',
    imports: [ExampleCardComponent, ButtonGroupExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="button-group-examples"
            class="example-card-host--wide"
            title="Button Group"
            description="Group related actions, pair an amount with its currency, or stack zoom controls vertically."
            packageName="@ui/components/button-group"
        >
            <iex-button-group-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ButtonGroupDetailedExamplesComponent {}
