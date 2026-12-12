import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiInputDirective } from '@ui/components/input';

/**
 * The Input preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-input-preview',
    imports: [UiInputDirective],
    templateUrl: './input-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputPreviewComponent {}
