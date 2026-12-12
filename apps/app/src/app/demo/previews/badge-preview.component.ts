import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiBadgeComponent } from '@ui/components/badge';

/**
 * The Badge preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-badge-preview',
    imports: [UiBadgeComponent],
    templateUrl: './badge-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BadgePreviewComponent {}
