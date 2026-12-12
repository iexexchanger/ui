import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TypographyExamplesComponent } from '../../pages/typography-examples.component';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Typography examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-typography-detailed-examples',
    imports: [ExampleCardComponent, TypographyExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="typography-examples"
            class="example-card-host--wide"
            title="Typography"
            description="Adjust text density and compare the spacing of headings, paragraphs, tables, and code."
            packageName="@ui/components/typography"
        >
            <iex-typography-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TypographyDetailedExamplesComponent {}
