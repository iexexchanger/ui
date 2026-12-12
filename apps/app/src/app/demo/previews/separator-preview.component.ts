import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiSeparatorComponent } from '@ui/components/separator';

/**
 * The Separator preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-separator-preview',
    imports: [UiSeparatorComponent],
    templateUrl: './separator-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeparatorPreviewComponent {}
