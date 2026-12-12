import { ChangeDetectionStrategy, Component, afterNextRender, signal } from '@angular/core';
import { UiCodeBlockComponent, UiCodeBlockHeaderDirective } from '@ui/components/code-block';
import type {
    UiCodeBlockHighlighter,
    UiCodeBlockToken,
    UiCodeBlockTokenKind,
} from '@ui/components/code-block';

/**
 * Covers every token category on a plain line, a highlighted line, and two diff lines. The same
 * fragments supply the source and adapter output so contrast checks exercise the public
 * highlighter.
 *
 * @returns Four lines covering all semantic token categories.
 */
function createContrastTokens(): readonly UiCodeBlockToken[] {
    const kinds: readonly UiCodeBlockTokenKind[] = [
        'plain',
        'comment',
        'keyword',
        'string',
        'number',
        'operator',
        'function',
        'property',
        'tag',
    ];
    const tokens: UiCodeBlockToken[] = [];
    for (let line = 0; line < 4; line += 1) {
        for (const [index, kind] of kinds.entries()) {
            let text = `${kind} `;
            if (index === kinds.length - 1) {
                text = line < 3 ? `${kind}\n` : kind;
            }
            tokens.push({ text, kind });
        }
    }
    return tokens;
}

/**
 * Exercises Code Block text, folding, and hydration. Source markup stays literal. Controls update
 * only public inputs and models.
 */
@Component({
    selector: 'verification-code-block',
    imports: [UiCodeBlockComponent, UiCodeBlockHeaderDirective],
    template: `
        <main id="code-block-fixture" [attr.data-hydrated]="hydrated() ? 'ready' : 'pending'">
            <h1>Code Block contract</h1>
            <button type="button" (click)="wrap.update(toggle)">Перенос строк</button>
            <button type="button" (click)="rtl.update(toggle)">Направление RTL</button>
            <button type="button" (click)="dark.update(toggle)">Тёмная тема</button>
            <section [class.dark]="dark()" [attr.dir]="rtl() ? 'rtl' : 'ltr'">
                <ui-code-block
                    [code]="source"
                    filename="example.ts"
                    language="typescript"
                    [lineNumbers]="true"
                    [highlightedLines]="[2]"
                    [addedLines]="[2]"
                    [removedLines]="[3]"
                    [wrap]="wrap()"
                    [collapsible]="true"
                    [collapsedLines]="2"
                    [(expanded)]="expanded"
                    ariaLabel="Проверяемый исходник"
                    expandLabel="Раскрыть исходник"
                    collapseLabel="Свернуть исходник"
                />
                <ui-code-block code="pnpm run verify" language="shell" [showCopy]="false">
                    <span uiCodeBlockHeader>Проверка сборки</span>
                </ui-code-block>
                <ui-code-block
                    data-testid="code-block-contrast"
                    [code]="contrastSource"
                    [highlighter]="contrastHighlighter"
                    [highlightedLines]="[2]"
                    [addedLines]="[3]"
                    [removedLines]="[4]"
                    [showCopy]="false"
                    ariaLabel="Контраст синтаксических категорий"
                />
            </section>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CodeBlockFixtureComponent {
    protected readonly source = [
        'const markup = "<img src=x onerror=alert(1)>";',
        'const ready = true;',
        'const removed = false;',
        'console.log(markup, ready);',
    ].join('\n');
    protected readonly expanded = signal(false);
    protected readonly wrap = signal(false);
    protected readonly rtl = signal(false);
    protected readonly dark = signal(false);
    protected readonly hydrated = signal(false);
    private readonly contrastTokens = createContrastTokens();
    protected readonly contrastSource = this.contrastTokens.map((token) => token.text).join('');
    /**
     * Supplies a dense token stream without HTML or external libraries.
     */
    protected readonly contrastHighlighter: UiCodeBlockHighlighter = () => this.contrastTokens;

    /**
     * Signals that the first browser render finished without altering the server-rendered tree.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set(true));
    }

    /**
     * Toggles the selected display option.
     *
     * @param current The current toggle state.
     * @returns The next state.
     */
    protected readonly toggle = (current: boolean): boolean => !current;
}
