import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiClipboardComponent } from '@ui/components/clipboard';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Clipboard examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-clipboard-detailed-examples',
    imports: [ExampleCardComponent, UiClipboardComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Clipboard"
            description="Copy a CLI command and get confirmation when the clipboard updates."
            packageName="@ui/components/clipboard"
        >
            <div class="example-row">
                <code class="rounded-md bg-muted px-2 py-1 text-sm">iex add button</code>
                <ui-clipboard value="iex add button" variant="button" showText />
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClipboardDetailedExamplesComponent {}
