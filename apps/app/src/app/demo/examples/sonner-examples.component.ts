import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { SonnerExamplesComponent } from '../../pages/sonner-examples.component';

/**
 * Loads the Sonner example on its own. The section overview reuses its layout, description, and
 * source.
 */
@Component({
    selector: 'iex-sonner-detailed-examples',
    imports: [ExampleCardComponent, SonnerExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Sonner"
            description="Track a save operation in one notification that updates when the promise resolves."
            packageName="@ui/components/sonner"
        >
            <iex-sonner-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SonnerDetailedExamplesComponent {}
