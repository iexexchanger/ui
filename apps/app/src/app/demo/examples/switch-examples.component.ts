import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { SwitchExamplesComponent } from '../../pages/switch-examples.component';

/**
 * Owns the Switch examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-switch-detailed-examples',
    imports: [ExampleCardComponent, SwitchExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="switch-examples"
            class="example-card-host--wide"
            title="Switch"
            description="Toggle a setting from its label or card and check the value submitted with the form."
            packageName="@ui/components/switch"
        >
            <iex-switch-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SwitchDetailedExamplesComponent {}
