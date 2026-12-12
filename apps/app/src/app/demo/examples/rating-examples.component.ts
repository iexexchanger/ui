import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiRatingComponent } from '@ui/components/rating';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Rating examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-rating-detailed-examples',
    imports: [ExampleCardComponent, UiRatingComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Rating"
            description="Rate the support experience from one to five stars. Select the same star again to clear it."
            packageName="@ui/components/rating"
        >
            <ui-rating
                ariaLabel="Support quality"
                toneMode="value"
                allowClear
                [(value)]="ratingValue"
            />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RatingDetailedExamplesComponent {
    protected readonly ratingValue = signal(4);
}
