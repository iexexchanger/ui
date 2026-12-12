import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { NumberFieldExamplesComponent } from '../../pages/number-field-examples.component';

/**
 * Loads localized number formats, size variants, and form examples on demand. The card
 * description also introduces the component page.
 */
@Component({
    selector: 'iex-number-field-detailed-examples',
    imports: [ExampleCardComponent, NumberFieldExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Number Field"
            description="Type a number or adjust it in steps with the buttons or arrow keys."
            packageName="@ui/components/number-field"
        >
            <iex-number-field-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NumberFieldDetailedExamplesComponent {}
