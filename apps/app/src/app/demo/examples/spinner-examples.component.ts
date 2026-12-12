import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SpinnerExamplesComponent } from '../../pages/spinner-examples.component';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Spinner examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-spinner-detailed-examples',
    imports: [ExampleCardComponent, SpinnerExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="spinner-examples"
            class="example-card-host--wide"
            title="Spinner"
            description="Compare spinner sizes in buttons and fields, then show progress as a percentage."
            packageName="@ui/components/spinner"
        >
            <iex-spinner-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpinnerDetailedExamplesComponent {}
