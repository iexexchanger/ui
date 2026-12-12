import { PopoverExamplesComponent } from '../../pages/popover-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Popover examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-popover-detailed-examples',
    imports: [ExampleCardComponent, PopoverExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="popover-examples"
            class="xl:col-span-2"
            title="Popover"
            description="Open a form next to its trigger or nest one popover inside another."
            packageName="@ui/components/popover"
        >
            <iex-popover-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PopoverDetailedExamplesComponent {}
