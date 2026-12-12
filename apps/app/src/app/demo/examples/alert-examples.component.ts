import { AlertExamplesComponent } from '../../pages/alert-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Alert examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-alert-detailed-examples',
    imports: [ExampleCardComponent, AlertExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="alert-examples"
            class="example-card-host--wide"
            title="Alert"
            description="Show a payment result, link to more details, or let users dismiss a notice."
            packageName="@ui/components/alert"
        >
            <iex-alert-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertDetailedExamplesComponent {}
