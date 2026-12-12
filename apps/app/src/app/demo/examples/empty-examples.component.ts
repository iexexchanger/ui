import { EmptyExamplesComponent } from '../../pages/empty-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Empty examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-empty-detailed-examples',
    imports: [ExampleCardComponent, EmptyExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="empty-examples"
            class="xl:col-span-2"
            title="Empty"
            description="Help users create their first project or upload a file when storage is empty."
            packageName="@ui/components/empty"
        >
            <iex-empty-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyDetailedExamplesComponent {}
