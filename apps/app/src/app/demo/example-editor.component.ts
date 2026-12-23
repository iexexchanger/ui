import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    computed,
    inject,
    input,
    linkedSignal,
    model,
    signal,
} from '@angular/core';
import { CodeBlockComponent } from './code-block.component';
import { formatExample } from './format-example';

/**
 * Displays a single example file. Edits update the page draft and the text users copy. The
 * template stays inert. Formatting loads on demand and belongs to the selected example.
 */
@Component({
    selector: 'iex-example-editor',
    imports: [CodeBlockComponent],
    host: { class: 'component-code-full' },
    template: `
        <iex-code-block
            [code]="text()"
            [label]="language() === 'html' ? 'Preview template' : 'Complete example source'"
            [language]="language()"
            [editing]="editing()"
            (edited)="update($event)"
        />
        <div class="source-actions">
            <span class="source-state" role="status">
                @if (formatting()) {
                    Formatting…
                } @else if (draft() !== null) {
                    Edited
                } @else {
                    {{ language() === 'html' ? 'HTML' : 'TypeScript' }}
                }
            </span>
            <button
                type="button"
                aria-label="Reset code"
                title="Restore original code"
                [disabled]="draft() === null"
                (click)="update(source())"
            >
                Reset
            </button>
            <button
                type="button"
                aria-label="Format code"
                [disabled]="formatting() || !text().trim()"
                (click)="format()"
            >
                Format
            </button>
            <button
                #edit
                type="button"
                class="source-edit"
                [attr.aria-label]="editing() ? 'Done' : 'Edit code'"
                (click)="toggleEditing(edit)"
            >
                {{ editing() ? 'Done' : 'Edit' }}
            </button>
        </div>
        @if (failed()) {
            <p class="source-error" role="alert">
                Could not format this code. Check the syntax and try again. Your text is unchanged.
            </p>
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExampleEditorComponent {
    /**
     * Original code for this example. Replacing it invalidates pending formatting work.
     */
    readonly source = input.required<string>();
    /**
     * Chooses the parser and the accessible label for the editor.
     */
    readonly language = input.required<'html' | 'typescript'>();
    /**
     * Holds the entire edited file. A null draft displays the original and enables switching.
     */
    readonly draft = model<string | null>(null);
    private readonly file = computed(() => ({ source: this.source(), language: this.language() }));
    protected readonly text = computed(() => this.draft() ?? this.source());
    protected readonly editing = signal(false);
    protected readonly formatting = linkedSignal({ source: this.file, computation: () => false });
    protected readonly failed = linkedSignal({ source: this.file, computation: () => false });
    private readonly destroyRef = inject(DestroyRef);
    private revision = 0;

    /**
     * Returns focus to the button on completion, including in WebKit, where clicking a button
     * may leave focus elsewhere.
     * @param trigger Mode toggle for the current file.
     */
    protected toggleEditing(trigger: HTMLButtonElement): void {
        this.editing.update((editing) => !editing);
        if (!this.editing()) {
            trigger.focus({ preventScroll: true });
        }
    }

    /**
     * Any edit invalidates pending formatting, even if the user restores the original text.
     * Empty strings are valid.
     * @param text Entire field contents after the edit.
     */
    protected update(text: string): void {
        this.revision++;
        this.formatting.set(false);
        this.failed.set(false);
        this.draft.set(text === this.source() ? null : text);
    }

    /**
     * Formats a snapshot of the current file. If loading or parsing fails, the original text
     * remains available for editing and copying. A late completion cannot change another
     * fixture even if its editor reuses this component instance.
     */
    protected async format(): Promise<void> {
        const revision = ++this.revision;
        const file = this.file();
        this.formatting.set(true);
        this.failed.set(false);
        try {
            const result = await formatExample(this.text(), file.language);
            if (!this.destroyRef.destroyed && revision === this.revision && this.file() === file) {
                this.update(result);
            }
        } catch {
            if (!this.destroyRef.destroyed && revision === this.revision && this.file() === file) {
                this.formatting.set(false);
                this.failed.set(true);
            }
        }
    }
}
