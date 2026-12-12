import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiCodeBlockComponent, UiCodeBlockFooterDirective } from '@ui/components/code-block';

/**
 * Displays source as text with a diff, line numbers, and controlled expansion. The example uses
 * the public API to copy the entire block even when collapsed.
 */
@Component({
    selector: 'iex-code-block-examples',
    imports: [UiCodeBlockComponent, UiCodeBlockFooterDirective],
    template: `
        <div class="w-full min-w-0 space-y-4">
            <ui-code-block
                [code]="example"
                language="typescript"
                filename="app.config.ts"
                lineNumbers
                [highlightedLines]="[3]"
                [addedLines]="[3]"
                [removedLines]="[2]"
                collapsible
                [collapsedLines]="4"
                [(expanded)]="expanded"
            >
                <p
                    uiCodeBlockFooter
                    class="border-t border-border px-4 py-2 text-xs text-muted-foreground"
                >
                    Copy includes every line. Rendering preserves the original source text.
                </p>
            </ui-code-block>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CodeBlockExamplesComponent {
    protected readonly expanded = signal(false);
    protected readonly example = [
        "import { ApplicationConfig } from '@angular/core';",
        '// Previous application configuration',
        'export const appConfig: ApplicationConfig = {',
        '    providers: [],',
        '};',
        '',
        '// Source is displayed as text and never executed.',
    ].join('\n');
}
