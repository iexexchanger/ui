import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { ButtonExamplesComponent } from '../../pages/button-examples.component';

/**
 * Owns the Button examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-button-detailed-examples',
    imports: [ExampleCardComponent, ButtonExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="button-examples"
            class="example-card-host--wide"
            title="Button"
            description="Compare button sizes and icons, then try a loading button that keeps keyboard focus."
            packageName="@ui/components/button"
        >
            <iex-button-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ButtonDetailedExamplesComponent {}
