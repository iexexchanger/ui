import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiCodeBlockComponent } from '@ui/components/code-block';

/**
 * Loads only Code Block and Clipboard. View Code shows the template and source used by the live
 * example.
 */
@Component({
    selector: 'iex-code-block-preview',
    imports: [UiCodeBlockComponent],
    templateUrl: './code-block-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CodeBlockPreviewComponent {
    protected readonly code =
        "import { UiCodeBlockComponent } from '@ui/components/code-block';\n\nconst ready = true;";
}
