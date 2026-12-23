import {
    Directive,
    ElementRef,
    afterNextRender,
    afterRenderEffect,
    forwardRef,
    inject,
    input,
    model,
    signal,
    untracked,
} from '@angular/core';
import type { AfterContentInit } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import { UiNativeResetScheduler } from '../../utils/native-reset';

/**
 * Example masks are starting points for specific formats, not country or identity validators.
 * Supply an explicit pattern for other formats.
 */
export const UI_INPUT_MASKS = {
    phone: '(###) ###-####',
    identifier: 'AA-####-****',
    postal: 'A#A #A#',
} as const;

/**
 * A mask maps raw digits (#), ASCII letters (A) and alphanumerics (*) to visible groups.
 * Separators are rendered only when the next group has content.
 */
export interface UiMaskResult {
    readonly raw: string;
    readonly display: string;
    readonly caret: number;
}

/**
 * Runs a single forward pass for both pasted and unformatted input. The caret follows the last
 * accepted character before the old selection, accounting for inserted separators.
 * @param text Raw or displayed input.
 * @param pattern A set of slots with punctuation or spaces between them.
 * @param cursor Original UTF-16 caret offset, defaulting to the end.
 */
export function applyUiMask(text: string, pattern: string, cursor = text.length): UiMaskResult {
    let raw = '';
    let display = '';
    let caret = 0;
    let slot = 0;
    let separators = '';
    for (let index = 0; index < text.length; index++) {
        while (slot < pattern.length && !'#A*'.includes(pattern[slot])) {
            separators += pattern[slot++];
        }
        if (slot === pattern.length) break;
        const char = text[index];
        const token = pattern[slot];
        if (token === '#' && !/[0-9]/.test(char)) continue;
        if (token === 'A' && !/[a-z]/i.test(char)) continue;
        if (token === '*' && !/[a-z0-9]/i.test(char)) continue;
        raw += char;
        display += separators + char;
        separators = '';
        slot++;
        if (index < cursor) caret = display.length;
    }
    return { raw, display, caret };
}

/**
 * Each history entry stores only text and selection offsets. Undo should restore the selection
 * that was replaced by a paste, not just the last visible character.
 */
interface MaskEdit {
    readonly text: string;
    readonly start: number;
    readonly end: number;
}

/**
 * Formats a native text or telephone input and exposes the unformatted string through rawValue
 * or ControlValueAccessor. For native submission omit the visible input's name and bind a named
 * hidden input to the raw model. Keep the native name instead to submit formatted text.
 */
@Directive({
    selector: 'input[uiInputMask]',
    exportAs: 'uiInputMask',
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiInputMaskDirective),
            multi: true,
        },
    ],
    host: {
        '[attr.value]': 'initialDisplay',
        '(beforeinput)': 'before($event)',
        '(input)': 'edit($event)',
        '(keydown)': 'undoShortcut($event)',
        '(blur)': 'blur()',
        '(compositionstart)': 'beginComposition()',
        '(compositionend)': 'endComposition()',
    },
})
export class UiInputMaskDirective implements ControlValueAccessor, AfterContentInit {
    protected initialDisplay = '';
    private readonly field = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
    private readonly reset = new UiNativeResetScheduler();
    private readonly cvaText = signal<string | undefined>(undefined);
    private readonly undo: MaskEdit[] = [];
    private readonly redo: MaskEdit[] = [];
    private composing = false;
    private compositionSource = '';
    private prior: MaskEdit | undefined;
    private last = '';
    private lastPattern = '';
    private notified = false;
    private change?: (text: string) => void;
    private touch?: () => void;

    /**
     * Punctuation separates # digit, A letter and * alphanumeric slots.
     */
    readonly uiInputMask = input.required<string>();
    /**
     * Unformatted input characters, emitted after a complete composition or edit.
     */
    readonly rawValue = model('');

    /**
     * Preserves input typed before hydration and disconnects native reset with the directive.
     * External model changes start a fresh edit history.
     */
    constructor() {
        afterNextRender(() => {
            const initial = this.cvaText() ?? this.rawValue();
            if (this.field.value !== this.field.defaultValue && !this.notified) this.format();
            this.reset.bind(
                () => this.field.form,
                () => {
                    this.composing = false;
                    this.clearHistory();
                    if (this.cvaText() === undefined) this.rawValue.set(initial);
                    this.render(this.cvaText() ?? initial);
                },
                this.field,
            );
        });
        afterRenderEffect(() => {
            const source = this.cvaText() ?? this.rawValue();
            const pattern = this.uiInputMask();
            untracked(() => {
                if (this.composing) return;
                if (source !== this.last || pattern !== this.lastPattern) {
                    this.clearHistory();
                    this.render(source);
                }
            });
        });
    }

    /**
     * Serialize the initial display for server rendering and the browser's native reset.
     * Wait until sibling form directives have supplied their initial accessor value, regardless
     * of directive registration order. Further writes affect only the live property.
     */
    ngAfterContentInit(): void {
        this.initialDisplay = applyUiMask(
            this.cvaText() ?? this.rawValue(),
            this.uiInputMask(),
        ).display;
    }

    /**
     * Captures replacement bounds before the browser performs native insertion or deletion.
     */
    protected before(event: InputEvent): void {
        if (this.blocked() || this.composing || event.defaultPrevented) return;
        if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
            if (event.cancelable && this.restore(event.inputType === 'historyUndo'))
                event.preventDefault();
            return;
        }
        this.prior = this.snapshot();
    }

    /**
     * Avoids mutating the DOM while the platform input method owns the composition.
     */
    protected beginComposition(): void {
        this.compositionSource = this.cvaText() ?? this.rawValue();
        this.prior = this.snapshot();
        this.composing = true;
    }

    /**
     * Commit the composition as one edit only while the original model and mask are current.
     * An intervening parent write wins and starts an independent edit history.
     */
    protected endComposition(): void {
        const source = this.cvaText() ?? this.rawValue();
        const superseded =
            !this.composing ||
            source !== this.compositionSource ||
            this.uiInputMask() !== this.lastPattern;
        this.composing = false;
        if (superseded || this.blocked()) {
            this.clearHistory();
            this.render(source);
            return;
        }
        this.format();
    }

    /**
     * Skips over punctuation on deletion without swallowing a neighboring digit.
     */
    protected edit(event: Event): void {
        if (this.blocked() || this.composing || ('isComposing' in event && event.isComposing))
            return;
        const prior = this.prior;
        const field = this.field;
        if (
            prior &&
            prior.start === prior.end &&
            'inputType' in event &&
            applyUiMask(field.value, this.uiInputMask()).raw === this.last
        ) {
            const cursor = field.selectionStart ?? 0;
            if (event.inputType === 'deleteContentBackward') {
                const previous = field.value.slice(0, cursor).search(/[a-z0-9][^a-z0-9]*$/i);
                if (previous >= 0) field.setRangeText('', previous, cursor, 'end');
            } else if (event.inputType === 'deleteContentForward') {
                const next = field.value.slice(cursor).search(/[a-z0-9]/i);
                if (next >= 0) field.setRangeText('', cursor, cursor + next + 1, 'start');
            }
        }
        this.format();
    }

    /**
     * Formatting can break native history. Intercept undo and redo only when this control has
     * an entry in that direction, leaving unrelated keyboard shortcuts untouched.
     */
    protected undoShortcut(event: KeyboardEvent): void {
        if (
            this.blocked() ||
            this.composing ||
            event.defaultPrevented ||
            event.altKey ||
            !(event.ctrlKey || event.metaKey) ||
            event.key.toLowerCase() !== 'z'
        )
            return;
        if (this.restore(!event.shiftKey)) event.preventDefault();
    }

    /**
     * Forwards native focus loss to Angular Forms.
     */
    protected blur(): void {
        this.touch?.();
    }

    /**
     * Renders programmatic writes without passing them back through the edit callback.
     */
    writeValue(value: unknown): void {
        this.cvaText.set(typeof value === 'string' ? value : '');
    }

    /**
     * Registers the raw value callback for Angular Forms.
     */
    registerOnChange(callback: (text: string) => void): void {
        this.change = callback;
    }

    /**
     * Registers the touched callback for Angular Forms.
     */
    registerOnTouched(callback: () => void): void {
        this.touch = callback;
    }

    /**
     * Reflects Angular Forms availability on the native input.
     */
    setDisabledState(disabled: boolean): void {
        this.field.disabled = disabled;
    }

    /**
     * Captures the currently displayed selection for keyboard history.
     */
    private snapshot(): MaskEdit {
        return {
            text: this.field.value,
            start: this.field.selectionStart ?? 0,
            end: this.field.selectionEnd ?? 0,
        };
    }

    /**
     * Includes disabled fieldsets in addition to the control's own editing restrictions.
     */
    private blocked(): boolean {
        return this.field.readOnly || this.field.matches(':disabled');
    }

    /**
     * Keeps history local to the current mask and model.
     */
    private clearHistory(): void {
        this.undo.length = 0;
        this.redo.length = 0;
        this.prior = undefined;
    }

    /**
     * Applies the current mask while preserving selection when the display already matches.
     */
    private render(text: string): void {
        this.lastPattern = this.uiInputMask();
        const result = applyUiMask(text, this.lastPattern);
        this.last = result.raw;
        if (this.field.value !== result.display) this.field.value = result.display;
    }

    /**
     * Commits a native edit once and retains at most fifty previous selections.
     */
    private format(): void {
        const result = applyUiMask(
            this.field.value,
            this.uiInputMask(),
            this.field.selectionStart ?? 0,
        );
        if (result.raw !== this.last && this.prior) {
            this.undo.push(this.prior);
            if (this.undo.length > 50) this.undo.shift();
            this.redo.length = 0;
        }
        this.prior = undefined;
        this.field.value = result.display;
        this.field.setSelectionRange(result.caret, result.caret);
        this.notify(result.raw);
    }

    /**
     * Restores both selection endpoints without recording a second edit.
     */
    private restore(backwards: boolean): boolean {
        const entry = (backwards ? this.undo : this.redo).pop();
        if (!entry) return false;
        (backwards ? this.redo : this.undo).push(this.snapshot());
        this.field.value = entry.text;
        this.field.setSelectionRange(entry.start, entry.end);
        this.notify(applyUiMask(entry.text, this.uiInputMask()).raw);
        return true;
    }

    /**
     * Avoids duplicate updates when compositionend is followed by a matching native input.
     */
    private notify(raw: string): void {
        this.notified = true;
        if (this.last === raw) return;
        this.last = raw;
        if (this.cvaText() === undefined) this.rawValue.set(raw);
        else this.cvaText.set(raw);
        this.change?.(raw);
    }
}
