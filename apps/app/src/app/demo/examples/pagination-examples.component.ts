import { PaginationExamplesComponent } from '../../pages/pagination-examples.component';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Pagination examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-pagination-detailed-examples',
    imports: [ExampleCardComponent, PaginationExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="pagination-examples"
            class="xl:col-span-2"
            title="Pagination"
            description="Use numbered links or let the component generate page numbers and ellipses."
            packageName="@ui/components/pagination"
        >
            <iex-pagination-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginationDetailedExamplesComponent {}
