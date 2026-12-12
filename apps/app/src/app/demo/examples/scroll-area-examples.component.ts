import { ScrollAreaExamplesComponent } from '../../pages/scroll-area-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Scroll Area examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-scroll-area-detailed-examples',
    imports: [ExampleCardComponent, ScrollAreaExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="scroll-area-examples"
            class="xl:col-span-2"
            title="Scroll Area"
            description="Add rows to a list and watch the scrollbar thumb adjust to the new content."
            packageName="@ui/components/scroll-area"
        >
            <iex-scroll-area-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScrollAreaDetailedExamplesComponent {}
