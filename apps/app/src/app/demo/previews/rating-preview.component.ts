import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiRatingComponent } from '@ui/components/rating';

/**
 * The Rating preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-rating-preview',
    imports: [UiRatingComponent],
    templateUrl: './rating-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RatingPreviewComponent {}
