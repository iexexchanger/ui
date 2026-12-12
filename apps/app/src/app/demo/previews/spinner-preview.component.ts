import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiSpinnerComponent } from '@ui/components/spinner';
import { UiButtonComponent } from '@ui/components/button';

/**
 * The Spinner preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-spinner-preview',
    imports: [UiSpinnerComponent, UiButtonComponent],
    templateUrl: './spinner-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpinnerPreviewComponent {}
