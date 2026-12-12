import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiClipboardComponent } from '@ui/components/clipboard';

/**
 * The Clipboard preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-clipboard-preview',
    imports: [UiClipboardComponent],
    templateUrl: './clipboard-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClipboardPreviewComponent {}
