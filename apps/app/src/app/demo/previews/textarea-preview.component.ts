import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiTextareaDirective } from '@ui/components/textarea';

/**
 * The Textarea preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-textarea-preview',
    imports: [UiTextareaDirective],
    templateUrl: './textarea-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextareaPreviewComponent {}
