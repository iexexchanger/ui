import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TooltipExamplesComponent } from '../../pages/tooltip-examples.component';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Tooltip examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-tooltip-detailed-examples',
    imports: [ExampleCardComponent, TooltipExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="tooltip-examples"
            class="md:col-span-2"
            title="Tooltip"
            description="Hover over a button or focus it to reveal a hint. Compare placement and shared delays."
            packageName="@ui/components/tooltip"
        >
            <iex-tooltip-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TooltipDetailedExamplesComponent {}
