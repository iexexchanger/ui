import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TableExamplesComponent } from '../../pages/table-examples.component';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Loads the detailed Table examples on demand using the same interactive components as the
 * page.
 */
@Component({
    selector: 'iex-table-detailed-examples',
    imports: [ExampleCardComponent, TableExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="table-examples"
            class="example-card-host--wide"
            title="Table"
            description="Display invoices, edit rows and sort amounts in a native table."
            packageName="@ui/components/table"
        >
            <iex-table-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableDetailedExamplesComponent {}
