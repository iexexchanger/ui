import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { CollapsibleExamplesComponent } from '../../pages/collapsible-examples.component';

/**
 * Groups all Collapsible variants in one catalog card and the Examples section. The local forms
 * and file tree load separately from the compact order preview.
 */
@Component({
    selector: 'iex-collapsible-detailed-examples',
    imports: [ExampleCardComponent, CollapsibleExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="collapsible-examples"
            class="example-card-host--wide"
            title="Collapsible"
            description="Expand an order summary, reveal settings, or browse a nested file tree."
            packageName="@ui/components/collapsible"
        >
            <iex-collapsible-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollapsibleDetailedExamplesComponent {}
