import {
    ChangeDetectionStrategy,
    Component,
    afterNextRender,
    computed,
    signal,
} from '@angular/core';
import { UiCodeBlockComponent } from '@ui/components/code-block';
import type { UiCodeBlockIncrementalHighlighter } from '@ui/components/code-block';

/**
 * Measures the work passed to the adapter independently of frame timing. The fixture refreshes the
 * snapshot on request after rendering.
 */
interface CodeStreamingMeasurements {
    readonly snapshot: number;
    readonly calls: number;
    readonly characters: number;
}

/**
 * Exercises long plain and incrementally highlighted sources through public inputs. Native buttons
 * drive all changes in both production E2E and SSR tests.
 */
@Component({
    selector: 'verification-code-block-streaming',
    imports: [UiCodeBlockComponent],
    template: `
        <main
            id="code-block-streaming-fixture"
            [attr.data-hydrated]="hydrated() ? 'ready' : 'pending'"
            class="grid gap-4 p-4"
        >
            <h1>Code Block streaming</h1>
            <div class="flex flex-wrap gap-2">
                <button type="button" id="code-stream-append" (click)="appendLine()">
                    Добавить строку
                </button>
                <button type="button" id="code-stream-edit" (click)="editPrefix()">
                    Изменить начало
                </button>
                <button type="button" id="code-stream-language" (click)="changeLanguage()">
                    Сменить язык
                </button>
                <button type="button" id="code-stream-failure" (click)="toggleFailure()">
                    Ошибка адаптера
                </button>
                <button type="button" id="code-stream-numbering" (click)="toggleNumbering()">
                    Нумерация текста
                </button>
                <button type="button" id="code-stream-measure" (click)="measure()">
                    Снять измерения
                </button>
            </div>
            <output
                id="code-stream-measurements"
                [attr.data-snapshot]="measurements().snapshot"
                [attr.data-calls]="measurements().calls"
                [attr.data-characters]="measurements().characters"
            >
                {{ measurements().calls }} вызовов, {{ measurements().characters }} символов
            </output>
            <ui-code-block
                data-testid="code-stream-plain"
                [code]="source()"
                [lineNumbers]="numbered()"
                [showCopy]="false"
                wrap
                maxHeight="12rem"
                ariaLabel="Обычный потоковый текст"
            />
            <ui-code-block
                data-testid="code-stream-incremental"
                [code]="source()"
                [language]="language()"
                [incrementalHighlighter]="highlighter()"
                lineNumbers
                maxHeight="12rem"
                ariaLabel="Последовательно подсвеченный текст"
            />
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CodeBlockStreamingFixtureComponent {
    /**
     * Provides enough lines to verify that the plain-text DOM stays bounded.
     */
    protected readonly source = signal(
        Array.from({ length: 5000 }, (_, index) => `line ${index}`).join('\n'),
    );

    /**
     * Changing the language must start a new highlighting sequence.
     */
    protected readonly language = signal('text');

    /**
     * Switches the first block between line layouts without changing its text.
     */
    protected readonly numbered = signal(false);

    /**
     * Marks hydration as complete before the first E2E interaction.
     */
    protected readonly hydrated = signal(false);

    /**
     * The metrics snapshot stays fixed during highlighting so hydration sees consistent values.
     */
    protected readonly measurements = signal<CodeStreamingMeasurements>({
        snapshot: 0,
        calls: 0,
        characters: 0,
    });
    private readonly fail = signal(false);
    private appendedLines = 0;

    /**
     * Counters must not notify Angular while the child component is computing its output.
     */
    private highlighterCalls = 0;
    private highlightedCharacters = 0;

    /**
     * Keeps the typed adapter stable until the error mode changes. Its state tracks completed
     * lines without relying on browser APIs or HTML.
     */
    protected readonly highlighter = computed<UiCodeBlockIncrementalHighlighter<number>>(() => {
        const fail = this.fail();
        return (code, _language, state) => {
            this.highlighterCalls += 1;
            this.highlightedCharacters += code.length;
            if (fail) throw new Error('Verification grammar failure');
            return {
                tokens: [{ text: code, kind: 'keyword' }],
                state: (state ?? 0) + (code.match(/\r\n|\r|\n/g)?.length ?? 0),
            };
        };
    });

    /**
     * Updates the marker after the client renders to preserve the initial server markup.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set(true));
    }

    /**
     * Appends one line to the current tail and leaves completed lines intact.
     */
    protected appendLine(): void {
        const next = this.appendedLines++;
        this.source.update((source) => `${source}\nnext ${next}`);
    }

    /**
     * Edits a completed line to verify that the grammar state resets fully.
     */
    protected editPrefix(): void {
        this.source.update((source) => source.replace(/^line 0/, 'edited line 0'));
    }

    /**
     * Switches the language identifier on the existing block.
     */
    protected changeLanguage(): void {
        this.language.update((language) => (language === 'text' ? 'typescript' : 'text'));
    }

    /**
     * Turns adapter failures on and off to verify lossless fallback and recovery.
     */
    protected toggleFailure(): void {
        this.fail.update((fail) => !fail);
    }

    /**
     * Switches between a single text node and per-line markup.
     */
    protected toggleNumbering(): void {
        this.numbered.update((numbered) => !numbered);
    }

    /**
     * Publishes accumulated adapter work on a separate user action. Publishing leaves the source,
     * language, and adapter identity unchanged.
     */
    protected measure(): void {
        this.measurements.set({
            snapshot: this.measurements().snapshot + 1,
            calls: this.highlighterCalls,
            characters: this.highlightedCharacters,
        });
    }
}
