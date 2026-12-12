import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiSkeletonComponent } from '@ui/components/skeleton';

/**
 * The Skeleton preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-skeleton-preview',
    imports: [UiSkeletonComponent],
    templateUrl: './skeleton-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkeletonPreviewComponent {}
