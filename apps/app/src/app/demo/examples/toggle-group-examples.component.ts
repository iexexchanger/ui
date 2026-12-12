import { ToggleGroupExamplesComponent } from '../../pages/toggle-group-examples/toggle-group-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Toggle Group examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-toggle-group-detailed-examples',
    imports: [ExampleCardComponent, ToggleGroupExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="toggle-group-examples"
            class="example-card-host--wide"
            title="Toggle Group"
            description="Choose several notification channels or switch between list and grid views."
            packageName="@ui/components/toggle-group"
        >
            <iex-toggle-group-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToggleGroupDetailedExamplesComponent {}
