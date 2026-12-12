import { SeparatorExamplesComponent } from '../../pages/separator-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Separator examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-separator-detailed-examples',
    imports: [ExampleCardComponent, SeparatorExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="separator-examples"
            class="example-card-host--wide"
            title="Separator"
            description="Separate rows in a list or place a vertical divider between navigation links."
            packageName="@ui/components/separator"
        >
            <iex-separator-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeparatorDetailedExamplesComponent {}
