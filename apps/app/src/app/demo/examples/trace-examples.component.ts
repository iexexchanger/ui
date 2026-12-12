import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';
import { TraceExamplesComponent } from '../../pages/trace-examples.component';

/**
 * Loads the Trace example on its own. The section overview reuses its layout, description, and
 * source.
 */
@Component({
    selector: 'iex-trace-detailed-examples',
    imports: [ExampleCardComponent, TraceExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Trace"
            description="Follow a document through three steps and expand a step to review its details."
            packageName="@ui/components/trace"
        >
            <iex-trace-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TraceDetailedExamplesComponent {}
