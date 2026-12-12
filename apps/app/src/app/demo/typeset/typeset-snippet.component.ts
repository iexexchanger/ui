import { DOCUMENT } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Injector,
    afterNextRender,
    inject,
    input,
    linkedSignal,
    viewChild,
} from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Check, Copy } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import { UiTextareaDirective } from '@ui/components/textarea';

/**
 * Displays and copies code in a modal panel. In WebKit, CDK's hidden field loses focus outside
 * the dialog. If the Clipboard API fails, select the code in an accessible field inside the
 * panel.
 */
@Component({
    selector: 'iex-typeset-snippet',
    imports: [UiButtonComponent, UiTextareaDirective, UiIconComponent],
    template: `
        <div class="title">
            <h3>{{ heading() }}</h3>
            <button
                uiButton
                variant="ghost"
                type="button"
                size="icon"
                [attr.aria-label]="status() === 'copied' ? 'Copied' : label()"
                [title]="label()"
                [disabled]="status() === 'pending'"
                focusableWhenDisabled
                (click)="copy()"
            >
                <ui-icon
                    [icon]="status() === 'copied' ? icons.check : icons.copy"
                    aria-hidden="true"
                />
            </button>
        </div>
        <ng-content />
        <span class="sr-only" role="status">{{ status() === 'copied' ? 'Copied' : '' }}</span>
        @if (status() === 'manual') {
            <p role="status">
                Clipboard access is unavailable. Copy the text from the field below.
            </p>
            <textarea
                uiTextarea
                #manual
                readonly
                spellcheck="false"
                [attr.aria-label]="label() + ' manually'"
                [value]="source()"
            ></textarea>
        } @else if (collapsed()) {
            <details>
                <summary>View stylesheet</summary>
                <pre tabindex="0"><code>{{ source() }}</code></pre>
            </details>
        } @else {
            <pre tabindex="0"><code>{{ source() }}</code></pre>
        }
    `,
    styleUrl: './typeset-snippet.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TypesetSnippetComponent {
    private readonly document = inject(DOCUMENT);
    private readonly destroyRef = inject(DestroyRef);
    private readonly injector = inject(Injector);
    private readonly manual = viewChild<ElementRef<HTMLTextAreaElement>>('manual');
    private resetTimer?: ReturnType<typeof setTimeout>;

    readonly heading = input.required<string>();
    readonly label = input.required<string>();
    readonly source = input.required<string>();
    readonly collapsed = input(false);
    protected readonly icons = { check: Check, copy: Copy };
    protected readonly status = linkedSignal<string, 'idle' | 'pending' | 'copied' | 'manual'>({
        source: this.source,
        computation: () => 'idle',
    });

    /**
     * Clears the confirmation timer when the code panel closes.
     */
    constructor() {
        this.destroyRef.onDestroy(() => clearTimeout(this.resetTimer));
    }

    /**
     * Requests text selection after each failed write, even if the field is already open. If
     * the user has switched snippets, keep the fallback field available without moving focus.
     * @param origin Element that had focus when the clipboard request started.
     */
    private showManualCopy(origin: Element | null): void {
        this.status.set('manual');
        afterNextRender(
            () => {
                const field = this.manual()?.nativeElement;
                if (!field || this.document.activeElement !== origin) return;
                field.focus();
                field.select();
            },
            { injector: this.injector },
        );
    }

    /**
     * Confirms writes only after the browser responds. Preserves the original focus for manual
     * copying and ignores responses for closed panels or replaced snippets.
     */
    protected async copy(): Promise<void> {
        const value = this.source();
        const origin = this.document.activeElement;
        clearTimeout(this.resetTimer);
        this.status.set('pending');
        try {
            const clipboard = this.document.defaultView?.navigator.clipboard;
            if (!clipboard) {
                this.showManualCopy(origin);
                return;
            }
            await clipboard.writeText(value);
            if (this.destroyRef.destroyed || this.source() !== value) return;
            this.status.set('copied');
            this.resetTimer = setTimeout(() => this.status.set('idle'), 1800);
        } catch {
            if (!this.destroyRef.destroyed && this.source() === value) this.showManualCopy(origin);
        }
    }
}
