import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiProgressComponent } from '@ui/components/progress';

/**
 * The Progress preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-progress-preview',
    imports: [UiProgressComponent],
    templateUrl: './progress-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgressPreviewComponent {}
