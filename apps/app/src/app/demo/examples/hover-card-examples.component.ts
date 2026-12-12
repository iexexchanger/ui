import { HoverCardExamplesComponent } from '../../pages/hover-card-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Hover Card examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-hover-card-detailed-examples',
    imports: [ExampleCardComponent, HoverCardExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="hover-card-examples"
            class="xl:col-span-2"
            title="Hover Card"
            description="Hover over a profile link to preview its details without leaving the page."
            packageName="@ui/components/hover-card"
        >
            <iex-hover-card-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HoverCardDetailedExamplesComponent {}
