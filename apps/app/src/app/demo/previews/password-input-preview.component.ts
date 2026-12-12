import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiPasswordInputComponent } from '@ui/components/password-input';

/**
 * The Password Input preview and View Code share the same template. The preview imports only
 * the dependencies used in that template.
 */
@Component({
    selector: 'iex-password-input-preview',
    imports: [UiPasswordInputComponent],
    templateUrl: './password-input-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordInputPreviewComponent {}
