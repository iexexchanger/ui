import { SelectExamplesComponent } from '../../pages/select-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Select examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-select-detailed-examples',
    imports: [ExampleCardComponent, SelectExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="select-examples"
            class="xl:col-span-2"
            title="Select"
            description="Select multiple options, search by label, or scroll through 5,000 virtualized items."
            packageName="@ui/components/select"
        >
            <iex-select-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectDetailedExamplesComponent {}
