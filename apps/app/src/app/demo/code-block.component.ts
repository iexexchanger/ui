import { Clipboard } from '@angular/cdk/clipboard';
import { DOCUMENT } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterRenderEffect,
    computed,
    effect,
    inject,
    input,
    output,
    signal,
    viewChild,
} from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Check, Code, Copy, Terminal } from '@lucide/icons';
import { highlight, type CodeToken } from './code-highlight';

const LANGUAGE_NAMES: ReadonlyMap<string, string> = new Map([
    ['terminal', 'Terminal'],
    ['typescript', 'TypeScript'],
    ['html', 'HTML'],
    ['css', 'CSS'],
    ['json', 'JSON'],
]);

/**
 * Shows highlighted code with a copy toolbar that stays in view while the source scrolls. File
 * labels take precedence over language names. Switching tabs clears pending copy feedback. The
 * editor overlays a native text field on the highlighted code and exposes a single copy to
 * screen readers. Setup guides can wrap long commands at argument boundaries.
 */
@Component({
    selector: 'iex-code-block',
    imports: [UiIconComponent],
    host: { class: 'code-block-host' },
    template: `
        <div class="code-block" [class.code-block--command]="language() === 'terminal'">
            <div class="code-block__toolbar">
                <div class="code-block__heading">
                    <ui-icon
                        [icon]="language() === 'terminal' ? terminalIcon : codeIcon"
                        aria-hidden="true"
                    />
                    <span>{{ heading() }}</span>
                </div>
                <button
                    class="code-block__copy"
                    type="button"
                    (click)="copy()"
                    [disabled]="copyPending()"
                    [attr.aria-label]="copied() ? 'Copied' : 'Copy code'"
                >
                    <ui-icon [icon]="copied() ? checkIcon : copyIcon" aria-hidden="true" />
                    <span>{{ copied() ? 'Copied' : 'Copy' }}</span>
                </button>
            </div>
            <div class="code-block__surface" dir="ltr" [class.is-editing]="editing()">
                <pre
                    #display
                    [attr.tabindex]="editing() ? null : 0"
                    [attr.aria-hidden]="editing() ? 'true' : null"
                    [class.code-block__wrapped-command]="wrappedCommand()"
                    [attr.aria-label]="label() || 'Code example'"
                ><code>@for (token of tokens(); track $index) {<span [class]="'code-' + token.kind">{{ token.text }}</span>}</code></pre>
                @if (editing()) {
                    <textarea
                        #editor
                        wrap="off"
                        autocomplete="off"
                        autocorrect="off"
                        autocapitalize="off"
                        spellcheck="false"
                        [attr.aria-label]="editorLabel()"
                        [value]="code()"
                        (input)="edited.emit(editor.value)"
                        (scroll)="alignHighlight(editor, display)"
                    ></textarea>
                }
            </div>
            <span
                [class]="
                    copyFailed()
                        ? 'block border-t px-4 py-3 text-xs text-muted-foreground'
                        : 'sr-only'
                "
                role="status"
            >
                {{
                    copied()
                        ? 'Code copied'
                        : copyFailed()
                          ? 'Unable to copy the code. Select it manually.'
                          : ''
                }}
            </span>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CodeBlockComponent {
    readonly code = input.required<string>();
    readonly language = input('html');
    /**
     * Wraps each terminal step between arguments. Off by default for multiline scripts
     * to preserve alignment. Clipboard content always retains the original line breaks.
     */
    readonly wrapCommands = input(false);
    readonly label = input('');
    readonly editing = input(false);
    readonly edited = output<string>();
    private readonly editor = viewChild<ElementRef<HTMLTextAreaElement>>('editor');
    private readonly display = viewChild.required<ElementRef<HTMLPreElement>>('display');
    protected readonly editorLabel = computed(
        () => (LANGUAGE_NAMES.get(this.language()) ?? this.language()) + ' editor',
    );

    /**
     * Displays the example label or the standard spelling of the language name. Preserves
     * unknown identifiers as supplied.
     */
    protected readonly heading = computed(
        () => this.label() || LANGUAGE_NAMES.get(this.language()) || this.language(),
    );

    /**
     * Single commands wrap automatically. Multiline terminal steps opt in when each line
     * is a separate command that can break at whitespace.
     */
    protected readonly wrappedCommand = computed(
        () =>
            this.language() === 'terminal' &&
            (this.wrapCommands() || !/[\r\n]/.test(this.code().trim())),
    );
    /**
     * Recomputes tokens when the source or language changes. Their text always matches the code
     * the user can copy, even while editing.
     */
    protected readonly tokens = computed<readonly CodeToken[]>(() =>
        highlight(this.code(), this.language(), this.wrapCommands()),
    );
    protected readonly copied = signal(false);
    protected readonly copyFailed = signal(false);
    protected readonly copyPending = signal(false);
    protected readonly copyIcon = Copy;
    protected readonly checkIcon = Check;
    protected readonly codeIcon = Code;
    protected readonly terminalIcon = Terminal;
    private readonly clipboard = inject(Clipboard);
    private readonly document = inject(DOCUMENT);
    private timer: ReturnType<typeof setTimeout> | undefined;
    private copyGeneration = 0;

    /**
     * Cancels the confirmation timer and ignores late clipboard responses when the source
     * changes or the view closes. After the editor renders in the browser, give it focus and
     * restore the reading position.
     */
    constructor() {
        afterRenderEffect(() => {
            const editor = this.editor()?.nativeElement;
            if (editor) {
                const display = this.display().nativeElement;
                editor.focus({ preventScroll: true });
                editor.scrollTo(display.scrollLeft, display.scrollTop);
            }
        });
        inject(DestroyRef).onDestroy(() => {
            clearTimeout(this.timer);
            this.copyGeneration++;
        });
        effect(() => {
            // Switching code tabs clears the previous snippet's copy confirmation.
            this.code();
            this.copyGeneration++;
            clearTimeout(this.timer);
            this.copied.set(false);
            this.copyFailed.set(false);
            this.copyPending.set(false);
        });
    }

    /**
     * Keeps the highlighted layer aligned with the caret without rerendering the Angular
     * template.
     * @param editor Native field that handles input and selection.
     * @param display Token layer behind the transparent field.
     */
    protected alignHighlight(editor: HTMLTextAreaElement, display: HTMLPreElement): void {
        display.scrollTo(editor.scrollLeft, editor.scrollTop);
    }

    /**
     * Copies the visible snippet through the Clipboard API, falling back to CDK on failure.
     * Abandons the attempt if the snippet changes or the user leaves the page.
     */
    protected async copy(): Promise<void> {
        clearTimeout(this.timer);
        const code = this.code();
        const generation = ++this.copyGeneration;
        this.copyPending.set(true);
        let success = false;
        try {
            const clipboard = this.document.defaultView?.navigator.clipboard;
            if (clipboard?.writeText) {
                // The Clipboard API confirms the write asynchronously. Use CDK when the browser
                // lacks the API or denies access.
                await clipboard.writeText(code);
                success = true;
            } else {
                success = this.clipboard.copy(code);
            }
        } catch {
            if (generation !== this.copyGeneration) {
                return;
            }
            success = this.clipboard.copy(code);
        }
        // The user may have switched tabs or left the page during the write. Show confirmation
        // only for the original snippet.
        if (generation !== this.copyGeneration) {
            return;
        }
        this.copyPending.set(false);
        this.copied.set(success);
        this.copyFailed.set(!success);
        this.timer = setTimeout(() => this.copied.set(false), 2000);
    }
}
