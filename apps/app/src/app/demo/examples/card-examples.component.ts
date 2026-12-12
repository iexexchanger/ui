import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CardExamplesComponent } from '../../pages/card-examples.component';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Card examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-card-detailed-examples',
    imports: [ExampleCardComponent, CardExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="card-examples"
            class="example-card-host--wide"
            title="Card"
            description="Adjust the spacing in a card or use it to group a sign-in form and its actions."
            packageName="@ui/components/card"
        >
            <iex-card-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CardDetailedExamplesComponent {}
