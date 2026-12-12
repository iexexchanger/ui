import { ChangeDetectionStrategy, Component } from '@angular/core';
import { DrawerExamplesComponent } from '../../pages/drawer-examples.component';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Drawer examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-drawer-detailed-examples',
    imports: [ExampleCardComponent, DrawerExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Drawer"
            description="Choose a delivery time in a side panel on desktop or a bottom drawer on mobile."
            packageName="@ui/components/drawer"
        >
            <app-drawer-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrawerDetailedExamplesComponent {}
