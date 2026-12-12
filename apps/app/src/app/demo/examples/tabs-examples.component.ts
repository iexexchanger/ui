import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TabsExamplesComponent } from '../../pages/tabs-examples.component';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Tabs examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-tabs-detailed-examples',
    imports: [ExampleCardComponent, TabsExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="tabs-examples"
            class="example-card-host--wide"
            title="Tabs"
            description="Navigate horizontal and vertical tabs, nest a second set, or keep form values between tabs."
            packageName="@ui/components/tabs"
        >
            <iex-tabs-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabsDetailedExamplesComponent {}
