import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { MarkerExamplesComponent } from '../../pages/marker-examples.component';

/**
 * Owns the Marker examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-marker-detailed-examples',
    imports: [ExampleCardComponent, MarkerExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="marker-examples"
            class="example-card-host--wide"
            title="Marker"
            description="Mark a new day in a feed, report a sync in progress, or show a completed deployment."
            packageName="@ui/components/marker"
        >
            <iex-marker-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarkerDetailedExamplesComponent {}
