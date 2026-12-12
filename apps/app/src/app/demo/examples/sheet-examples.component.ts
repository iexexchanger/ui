import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { SheetExamplesComponent } from '../../pages/sheet-examples.component';

/**
 * Loads the Sheet example on its own. The section overview reuses its layout, description, and
 * source.
 */
@Component({
    selector: 'iex-sheet-detailed-examples',
    imports: [ExampleCardComponent, SheetExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Sheet"
            description="Open a panel from any of the four screen edges and compare its placement in RTL."
            packageName="@ui/components/sheet"
        >
            <app-sheet-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SheetDetailedExamplesComponent {}
