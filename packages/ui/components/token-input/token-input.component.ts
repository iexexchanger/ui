import { isUiReplay } from '../../utils/activation';
import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { injectUiText, uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    forwardRef,
    inject,
    input,
    model,
    numberAttribute,
    output,
    signal,
    viewChild,
    type OnChanges,
    type OnInit,
    type SimpleChanges,
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';
import {
    UI_FORM_CONTROL_BRIDGE,
    type UiFormControlBridge,
    type UiFormControlState,
} from '../form/form.tokens';
import { mergeIds } from '../form/form.utils';
import { isDomNode } from '../../utils/dom';
import { UiNativeFormName } from '../../utils/native-form-name';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import type { UiInputSize } from '../input/input.types';
import { collectTokens, splitTokens } from './token-input.utils';
import type { UiTokenInputRejection } from './token-input.types';
import { tokenInputVariants } from './token-input.variants';

/**
 * Composite editor for string tokens. Only confirmed values enter the form, each under the same
 * name. The separately labeled draft input retains native editing shortcuts and IME behavior.
 * Replacing the list ends editing of the previous record.
 */
@Component({
    selector: 'ui-token-input',
    imports: [UiDraftValueDirective],
    exportAs: 'uiTokenInput',
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiTokenInputComponent),
            multi: true,
        },
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiTokenInputComponent) },
    ],
    template: `
        @for (token of value(); track $index) {
            <span
                data-slot="token"
                class="inline-flex min-w-0 max-w-full items-center gap-1 rounded-md bg-secondary ps-2 text-sm text-secondary-foreground"
            >
                <bdi class="min-w-0 wrap-anywhere">{{ token }}</bdi>
                <button
                    type="button"
                    class="inline-flex size-[max(1.5rem,var(--ui-input-action-size))] shrink-0 items-center justify-center rounded-md hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                    [attr.aria-label]="localizedRemoveLabel() + ' ' + token"
                    [disabled]="isDisabled() || readonly()"
                    (click)="remove($index)"
                >
                    <span aria-hidden="true">×</span>
                </button>
            </span>
            @if (nativeName()) {
                <input
                    type="hidden"
                    [name]="nativeName()"
                    [attr.form]="form()"
                    [value]="token"
                    [disabled]="isDisabled()"
                />
            }
        }
        <input
            #editor
            type="text"
            data-slot="token-input-editor"
            class="min-w-0 flex-[1_1_6rem] bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground md:text-sm"
            [id]="inputId()"
            [attr.form]="form()"
            [attr.aria-invalid]="isInvalid() || null"
            [attr.aria-labelledby]="labelledBy()"
            [attr.aria-describedby]="describedBy()"
            [disabled]="isDisabled()"
            [readOnly]="readonly()"
            [uiDraftValue]="draft()"
            [required]="isRequired() && value().length === 0"
            [attr.aria-required]="isRequired() || null"
            [attr.aria-label]="ariaLabel()"
            [placeholder]="placeholder()"
            (input)="editDraft(editor.value, $event)"
            (paste)="handlePaste($event)"
            (keydown)="handleKey($event)"
        />
        <span class="sr-only" role="status">{{ feedback() }}</span>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        'data-slot': 'token-input',
        '[attr.data-size]': 'uiSize()',
        '[attr.data-disabled]': 'isDisabled() ? "" : null',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-describedby]': 'null',
        '[attr.aria-labelledby]': 'null',
        '[attr.data-invalid]': 'isInvalid() ? "" : null',
        '(focusout)': 'leave($event)',
        '[class]': 'classes()',
    },
})
export class UiTokenInputComponent
    implements
        OnInit,
        OnChanges,
        ControlValueAccessor,
        FormValueControl<string[]>,
        UiFormControlBridge
{
    private readonly translateUi = injectUiText();
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly formState = signal<UiFormControlState | null>(null);
    private readonly cvaDisabled = signal(false);
    private usesAccessor = false;
    private change: (value: string[]) => void = () => {};
    private notifyTouched: () => void = () => {};
    private readonly editor = viewChild.required<ElementRef<HTMLInputElement>>('editor');
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-token-input-');
    private readonly nativeReset = new UiNativeResetScheduler();
    private initialValue: string[] = [];
    private lastCommit: readonly string[] | null = null;
    private pendingTokens: readonly string[] | null = null;
    private hasDraftError = false;

    /** Confirmed strings. Updates never mutate the caller's array. */
    readonly value = model<string[]>([]);
    /** ID of the inner editor for an external label. */
    readonly id = input<string | null>(null);
    /** Name for repeated `FormData` fields. An empty string omits them from submission. */
    readonly name = input('');
    private readonly nativeFormName = new UiNativeFormName(this.name);
    protected readonly nativeName = this.nativeFormName.value;
    /** Owner form ID when the editor sits outside the form. */
    readonly form = input<string | null>(null);
    /** Commits the draft before focus leaves the entire group. */
    readonly addOnBlur = input(false, { transform: booleanAttribute });
    /** Error state. With `uiFormControl`, the adapter determines when to display errors. */
    readonly invalid = input(false, { transform: booleanAttribute });
    /** IDs of external labels for the editor. */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });
    /** IDs of instructions and field requirements. */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });
    /** Accessible name when no visible label is available. */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    /** Placeholder for the empty editor. */
    readonly placeholder = input('');
    /** Text preceding the token value in the remove button's accessible name. */
    readonly removeLabel = input($localize`:@@uiTokenInput.remove:Удалить`);
    protected readonly localizedRemoveLabel = uiLabel(this.removeLabel, 'uiTokenInput.remove', 'Remove');
    /** Requires at least one confirmed value. */
    readonly required = input(false, { transform: booleanAttribute });
    /** Excludes all associated tokens from native submission. */
    readonly disabled = input(false, { transform: booleanAttribute });
    /** Prevents edits while preserving focus and submission of confirmed tokens. */
    readonly readonly = input(false, { transform: booleanAttribute });
    /** Separators for typed and pasted text. Enter and line breaks always work. */
    readonly separators = input(',');
    /** Allows duplicate tokens. Matching is case-sensitive by default. */
    readonly allowDuplicates = input(false, { transform: booleanAttribute });
    /** Maximum token count. Changing the limit never truncates external values. */
    readonly maxTokens = input(Infinity, { transform: numberAttribute });
    /** Reports rejected strings once per paste or commit. */
    readonly rejected = output<UiTokenInputRejection>();
    /** Density from the shared field size scale. */
    readonly uiSize = input<UiInputSize>('default');
    /** Styling utilities for the container. */
    readonly className = input('', { alias: 'class' });

    protected readonly inputId = computed(
        () => this.id() ?? this.formState()?.id ?? this.fallbackId,
    );
    protected readonly isDisabled = computed(
        () => this.disabled() || this.cvaDisabled() || !!this.formState()?.disabled,
    );
    protected readonly isRequired = computed(() => this.required() || !!this.formState()?.required);
    protected readonly isInvalid = computed(() => this.formState()?.invalid ?? this.invalid());
    protected readonly describedBy = computed(() =>
        mergeIds(this.ariaDescribedBy(), this.formState()?.describedBy),
    );
    protected readonly labelledBy = computed(() =>
        mergeIds(this.ariaLabelledBy(), this.formState()?.labelledBy),
    );
    protected readonly feedback = signal('');
    protected readonly draft = signal('');
    protected readonly classes = computed(() =>
        tokenInputVariants(this.uiSize(), this.className()),
    );

    /**
     * Synchronizes validation with inputs after rendering and restores the initial list after an
     * uncanceled reset. Angular releases the binding on removal.
     */
    constructor() {
        afterRenderEffect(() => this.syncDraftValidity());
        afterRenderEffect((cleanup) => {
            this.form();
            const input = this.editor().nativeElement;
            cleanup(
                this.nativeReset.bind(
                    () => input.form,
                    () => {
                        if (!this.usesAccessor) this.value.set([...this.initialValue]);
                        this.replaceDraft();
                    },
                    input.getRootNode(),
                ),
            );
        });
    }

    /**
     * Nonempty draft text can pass native `required` validation while the form still has no tokens.
     * Set the error before `input` bubbles to the form and recheck after external changes, avoiding
     * redundant writes.
     */
    private syncDraftValidity(): void {
        const incomplete = this.isRequired() && !this.value().length && !!this.draft();
        if (incomplete === this.hasDraftError) return;
        this.hasDraftError = incomplete;
        const message = incomplete
            ? this.translateUi('uiTokenInput.confirm', $localize`:@@uiTokenInput.confirm:Подтвердите значение клавишей Enter.`, 'Press Enter to confirm.')
            : '';
        this.editor().nativeElement.setCustomValidity(message);
    }

    /**
     * Captures the initial content before the first user edit.
     */
    ngOnInit(): void {
        this.nativeFormName.initialize();
        this.initialValue = [...this.value()];
    }

    /**
     * Tracks an explicit name before Signal Forms connects. Drop the old draft when switching
     * records, but keep any paste remainder when a two-way binding echoes the same array after
     * commit.
     *
     * @param changes Input updates from the field owner.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.nativeFormName.onChanges(changes);
        const value = changes['value'];
        if (!value) return;
        if (value.currentValue !== this.lastCommit) this.discardDraft();
        this.lastCommit = null;
    }

    /**
     * Accepts an external value without reporting a user action to the form.
     *
     * @param value Angular Forms data. A reset to `null` represents an empty list.
     */
    writeValue(value: unknown): void {
        this.usesAccessor = true;
        const tokens = Array.isArray(value)
            ? value.filter((token: unknown): token is string => typeof token === 'string')
            : [];
        this.value.set(tokens);
        this.lastCommit = null;
        this.discardDraft();
    }

    /**
     * Clears feedback and unfinished input on an external write. Before the first render
     * `viewChild` is unavailable and the draft is already empty.
     */
    private discardDraft(): void {
        if (this.draft()) this.replaceDraft();
        else this.feedback.set('');
    }

    /**
     * Registers the callback that sends new arrays to Angular Forms.
     *
     * @param callback Recipient of one committed user action.
     */
    registerOnChange(callback: (tokens: string[]) => void): void {
        this.change = callback;
    }

    /**
     * Registers the end-of-editing handler.
     *
     * @param callback Receives touched notifications, including with `updateOn: 'blur'`.
     */
    registerOnTouched(callback: () => void): void {
        this.notifyTouched = callback;
    }

    /**
     * Preserves the field's explicit disabled state independently of Angular Forms.
     *
     * @param disabled Disabled state supplied by the form.
     */
    setDisabledState(disabled: boolean): void {
        this.cvaDisabled.set(disabled);
    }

    /**
     * Forwards composite form metadata to the native editor.
     *
     * @param state Form metadata, or `null` after disconnection.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formState.set(state);
    }

    /**
     * Focuses the editor with native `preventScroll` support.
     *
     * @param options Browser focus settings.
     */
    focus(options?: FocusOptions): void {
        this.editor().nativeElement.focus(options);
    }

    /**
     * Treats token buttons as part of one field. Commit the draft before notifying Angular Forms
     * that editing has ended.
     *
     * @param event Focus moving from the input or a token button.
     */
    protected leave(event: FocusEvent): void {
        if (isDomNode(event.relatedTarget) && this.host.contains(event.relatedTarget)) return;
        if (this.addOnBlur() && this.draft() && !this.locked()) {
            this.accept();
        }
        this.notifyTouched();
    }

    /**
     * Sends one new array to the model and CVA handlers. Keep its reference to distinguish an
     * echoed `valueChange` from a record replacement.
     *
     * @param next New snapshot that leaves earlier arrays untouched.
     */
    private commit(next: string[]): void {
        this.lastCommit = next;
        this.value.set(next);
        this.change(next);
    }

    /**
     * Preserves IME composition and editing shortcuts. An empty editor keeps native form submission
     * on Enter. A queued key has already edited the native field and may predate later tokens.
     *
     * @param event Keyboard action to commit the current draft.
     */
    protected handleKey(event: KeyboardEvent): void {
        if (
            this.locked() ||
            isUiReplay(event) ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey
        )
            return;
        const text = this.draft();
        if (event.key === 'Backspace' && !text && this.value().length) {
            event.preventDefault();
            this.remove(this.value().length - 1);
            return;
        }
        if (event.key === 'Escape' && text) {
            event.preventDefault();
            this.replaceDraft();
            return;
        }
        const isSeparator = [...this.separators()].includes(event.key);
        if (!isSeparator && (event.key !== 'Enter' || !text)) return;
        event.preventDefault();
        this.accept();
    }

    /**
     * Updates only the draft until a commit action. On-screen keyboards can omit `keydown` but
     * supply the inserted character through `InputEvent`. Leave composing text uncommitted.
     *
     * @param value Full field contents after native editing.
     * @param event Original browser input event.
     */
    protected editDraft(value: string, event: Event): void {
        if (this.locked()) return;
        if (
            event instanceof InputEvent &&
            !event.isComposing &&
            event.inputType === 'insertText' &&
            event.data &&
            [...this.separators()].includes(event.data) &&
            value.endsWith(event.data)
        ) {
            this.accept(splitTokens(value, this.separators()));
            return;
        }
        this.feedback.set('');
        this.pendingTokens = null;
        this.draft.set(value);
        this.syncDraftValidity();
    }

    /**
     * Replaces the selected text on a batch paste. Leave a single string to the browser to preserve
     * caret position and edit history. During replay the native draft already includes the paste.
     *
     * @param event Native paste event.
     */
    protected handlePaste(event: ClipboardEvent): void {
        if (this.locked() || isUiReplay(event) || event.defaultPrevented) return;
        const clip = event.clipboardData?.getData('text/plain');
        if (!clip || splitTokens(clip, this.separators()).length < 2) return;
        event.preventDefault();
        const field = this.editor().nativeElement;
        const start = field.selectionStart ?? field.value.length;
        const end = field.selectionEnd ?? start;
        const merged = field.value.slice(0, start) + clip + field.value.slice(end);
        this.accept(splitTokens(merged, this.separators()));
    }

    /**
     * Updates the list at most once per operation. Leave excess values in the editor and report the
     * reason.
     *
     * @param parts New paste fragments. Enter or blur retries the remainder with its original
     *     boundaries until the first manual edit.
     */
    private accept(parts?: readonly string[]): void {
        const fragments = parts ?? this.pendingTokens;
        const { accepted, duplicates, overflow } = collectTokens(
            this.value(),
            fragments ?? splitTokens(this.draft(), this.separators()),
            this.maxTokens(),
            this.allowDuplicates(),
        );
        this.replaceDraft(overflow);
        if (accepted.length) this.commit([...this.value(), ...accepted]);
        if (overflow.length) {
            this.feedback.set(
                this.translateUi('uiTokenInput.limit', $localize`:@@uiTokenInput.limit:Достигнуто максимальное число значений.`, 'Maximum number of values reached.'),
            );
        } else if (duplicates.length) {
            this.feedback.set(this.translateUi('uiTokenInput.duplicate', $localize`:@@uiTokenInput.duplicate:Это значение уже добавлено.`, 'Value already added.'));
        }
        if (duplicates.length || overflow.length) {
            this.rejected.emit({ duplicates, overflow });
        }
    }

    /**
     * Checks native fieldset disablement at the moment of interaction, even before signals update.
     */
    private locked(): boolean {
        return (
            this.isDisabled() || this.readonly() || this.editor().nativeElement.matches(':disabled')
        );
    }

    /**
     * Resets both DOM and model. Rapid typing followed by Enter can restore the previous signal
     * value within one Angular pass, causing the binding to skip its write.
     *
     * @param remaining Values over the limit. Store boundaries separately because single-line
     *     inputs discard newlines.
     */
    private replaceDraft(remaining: readonly string[] = []): void {
        const separator = [...this.separators()][0] ?? ',';
        const text = remaining.join(separator + ' ');
        this.pendingTokens = remaining.length ? [...remaining] : null;
        this.feedback.set('');
        this.draft.set(text);
        this.editor().nativeElement.value = text;
    }

    /**
     * Removes one token and restores focus before its button leaves the DOM.
     *
     * @param index Token position in the current list.
     */
    protected remove(index: number): void {
        if (this.locked()) return;
        this.feedback.set('');
        this.commit(this.value().filter((_, position) => position !== index));
        this.focus();
    }
}
