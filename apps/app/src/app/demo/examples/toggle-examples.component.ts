import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { ToggleExamplesComponent } from '../../pages/toggle-examples.component';

/**
 * Owns the Toggle examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-toggle-detailed-examples',
    imports: [ExampleCardComponent, ToggleExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="toggle-examples"
            class="example-card-host--wide"
            title="Toggle"
            description="Toggle bold or italic formatting, or bookmark a page with a single button."
            packageName="@ui/components/toggle"
        >
            <iex-toggle-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToggleDetailedExamplesComponent {}
