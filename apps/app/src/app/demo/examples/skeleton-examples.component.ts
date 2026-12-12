import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SkeletonExamplesComponent } from '../../pages/skeleton-examples.component';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Skeleton examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-skeleton-detailed-examples',
    imports: [ExampleCardComponent, SkeletonExamplesComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="skeleton-examples"
            class="example-card-host--wide"
            title="Skeleton"
            description="Preview placeholders for a profile, form, or table and turn the pulse animation on or off."
            packageName="@ui/components/skeleton"
        >
            <iex-skeleton-examples />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkeletonDetailedExamplesComponent {}
