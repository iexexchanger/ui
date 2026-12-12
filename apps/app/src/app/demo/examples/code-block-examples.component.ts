import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { CodeBlockExamplesComponent } from '../../pages/code-block-examples.component';

/**
 * Loads the Code Block example on its own. The section overview reuses its layout, description,
 * and source.
 */
@Component({
    selector: 'iex-code-block-detailed-examples',
    imports: [ExampleCardComponent, CodeBlockExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Code Block"
            description="Review added and removed lines, expand the snippet, or copy the entire file."
            packageName="@ui/components/code-block"
        >
            <iex-code-block-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CodeBlockDetailedExamplesComponent {}
