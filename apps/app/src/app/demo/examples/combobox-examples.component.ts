import { ComboboxExamplesComponent } from '../../pages/combobox-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Combobox examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-combobox-detailed-examples',
    imports: [ExampleCardComponent, ComboboxExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="combobox-examples"
            class="example-card-host--wide"
            title="Combobox"
            description="Search for a framework, select several as chips, or filter options inside the dropdown."
            packageName="@ui/components/combobox"
        >
            <iex-combobox-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComboboxDetailedExamplesComponent {}
