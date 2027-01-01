import { isUiReplay } from '../../utils/activation';
import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { uiLabel } from '../../utils/locale';
import { UiNativeFormName } from '../../utils/native-form-name';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    ViewChild,
    afterNextRender,
    afterRenderEffect,
    booleanAttribute,
    computed,
    effect,
    forwardRef,
    input,
    inject,
    model,
    output,
    signal,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';

import { cn, UiIdGenerator } from '../../utils';
import { UI_INPUT_OTP_CONTEXT } from './input-otp.tokens';
import type { UiInputOtpContext } from './input-otp.tokens';
import {
    REGEXP_ONLY_DIGITS,
    clamp,
    createOtpCharacterPattern,
    extractOtpCharacters,
    normalizeOtpMaxLength,
    normalizeOtpValue,
} from './input-otp.utils';

/**
 * Value accessor provider for the one-time code input.
 */
const INPUT_OTP_VALUE_ACCESSOR = {
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => UiInputOtpComponent),
    multi: true,
};

/**
 * Root control for entering a one-time code.
 *
 * Supports two-way `[(value)]` binding, Angular Forms through CVA, pasting, keyboard
 * navigation, and character filtering by pattern. Slot indices increase from left to right
 * so the first character and the arrow keys stay in sync in right-to-left layouts.
 */
@Component({
    selector: 'ui-input-otp',
    imports: [UiDraftValueDirective],
    template: `
        <div role="group" [class]="containerClass()" (click)="onContainerClick($event)">
            <input
                #hiddenInput
                type="text"
                [id]="id() ?? fallbackId"
                [attr.name]="nativeName() || null"
                [uiDraftValue]="getValue()"
                [disabled]="isDisabled()"
                [readOnly]="readonly()"
                [required]="required()"
                [attr.inputmode]="inputMode()"
                [attr.autocomplete]="autocomplete()"
                [attr.aria-label]="nativeAriaLabel() ?? localizedAriaLabel()"
                [attr.aria-describedby]="ariaDescribedBy()"
                [attr.aria-invalid]="isInvalid() ? 'true' : null"
                [attr.maxlength]="nativeMaxLength()"
                [class]="inputClass()"
                (focus)="onInputFocus()"
                (blur)="onInputBlur()"
                (keydown)="onInputKeydown($event)"
                (input)="onInputInput($event)"
                (paste)="onInputPaste($event)"
                (select)="onNativeSelection()"
                (compositionend)="onInputInput($event)"
            />

            <ng-content />
        </div>
    `,
    styles: [
        `
            :host {
                display: inline-flex;
                width: auto;
                max-width: 100%;
            }

            :host([data-size='sm']) {
                --ui-otp-slot-size: 2rem;
            }

            :host([data-size='lg']) {
                --ui-otp-slot-size: 3rem;
            }

            .ui-input-otp-hidden-input {
                position: absolute;
                width: 1px;
                height: 1px;
                opacity: 0;
                pointer-events: none;
                left: 0;
                top: 0;
            }
        `,
    ],
    providers: [
        INPUT_OTP_VALUE_ACCESSOR,
        {
            provide: UI_INPUT_OTP_CONTEXT,
            useExisting: forwardRef(() => UiInputOtpComponent),
        },
    ],
    exportAs: 'uiInputOtp',
    host: {
        'data-slot': 'input-otp',
        dir: 'ltr',
        '[attr.data-size]': 'size()',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.data-invalid]': 'isInvalid() ? "true" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiInputOtpComponent implements OnInit, OnChanges, ControlValueAccessor, UiInputOtpContext {
    private readonly nativeReset = new UiNativeResetScheduler();
    private initialValue = '';
    private hasWrittenValue = false;
    protected readonly fallbackId = inject(UiIdGenerator).getId('ui-input-otp-');
    readonly id = input<string | null>(null);
    readonly name = input('');

    /**
     * Default cell size. When space is limited, cells shrink proportionally without changing
     * the input order.
     */
    readonly size = input<'sm' | 'md' | 'lg'>('md');

    /**
     * Uses the Signal Forms field name while preserving an explicit `name` input.
     */
    private readonly nativeFormName = new UiNativeFormName(this.name);
    protected readonly nativeName = this.nativeFormName.value;
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });
    /** Supports the standard ARIA attribute alongside the existing `ariaLabel` input. */
    readonly nativeAriaLabel = input<string | null>(null, { alias: 'aria-label' });
    readonly readonly = input(false, { transform: booleanAttribute });
    readonly required = input(false, { transform: booleanAttribute });
    readonly touched = model(false);
    readonly touch = output<void>();

    /**
     * Maximum code length. Defaults to six slots when Signal Forms omits the rule. Accepts
     * `undefined` on write and always returns a number.
     */
    readonly maxLength = input<number, number | undefined>(6, {
        transform: (value: number | undefined): number => normalizeOtpMaxLength(value ?? 6),
    });

    /**
     * Pattern that defines which characters are allowed.
     *
     * Accepts a string, a `RegExp`, a `readonly RegExp[]` of full-code validators from Signal
     * Forms, or `null`.
     */
    readonly pattern = input<string | RegExp | readonly RegExp[] | null>(REGEXP_ONLY_DIGITS);

    /**
     * Input mode for the hidden field.
     */
    readonly inputMode = input<string>('numeric');

    /**
     * Autocomplete hint for the hidden field.
     */
    readonly autocomplete = input<string>('one-time-code');

    /**
     * Localized accessible name for the underlying one-time code field. An explicit label or
     * the standard `aria-label` input takes precedence.
     */
    readonly ariaLabel = input<string>($localize`:@@ui.inputOtp.ariaLabel:Одноразовый код`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.inputOtp.ariaLabel', 'One-time code');

    /**
     * Whether the control is disabled.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Whether the control is invalid.
     */
    readonly invalid = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Focuses the field after the first browser render.
     */
    readonly autoFocus = input(false, {
        transform: booleanAttribute,
    });

    /**
     * One-time code shared through two-way binding.
     */
    readonly value = model<string>('');

    /**
     * Emitted when all slots are filled.
     */
    readonly completed = output<string>();

    /**
     * Hidden input element.
     */
    @ViewChild('hiddenInput', { static: true })
    private readonly hiddenInputRef!: ElementRef<HTMLInputElement>;

    /**
     * CVA callback for value changes.
     */
    private onChangeFn: ((value: string) => void) | null = null;

    /**
     * CVA callback that marks the control as touched.
     */
    private onTouchedFn: (() => void) | null = null;

    /**
     * Disabled state supplied by CVA.
     */
    private readonly cvaDisabled = signal(false);

    /**
     * Whether the hidden input has focus.
     */
    private readonly focused = signal(false);

    /**
     * Index of the active slot.
     */
    private readonly activeIndex = signal(0);

    /**
     * Last value for which `completed` was emitted.
     */
    private readonly lastCompletedValue = signal<string | null>(null);

    /**
     * Normalized character pattern.
     */
    private readonly characterPattern = computed<RegExp | null>(() => {
        return createOtpCharacterPattern(this.pattern());
    });

    /**
     * Normalized maximum length.
     */
    protected readonly normalizedMaxLength = computed<number>(() => {
        return normalizeOtpMaxLength(this.maxLength(), 6);
    });

    /**
     * HTML `maxlength` counts UTF-16 code units. Slots count Unicode characters. Numeric codes
     * use the exact native limit. Custom patterns allow surrogate pairs, with
     * `normalizeOtpValue` enforcing the slot count.
     */
    protected readonly nativeMaxLength = computed(() =>
        this.characterPattern()?.source === createOtpCharacterPattern(REGEXP_ONLY_DIGITS)?.source
            ? this.normalizedMaxLength()
            : this.normalizedMaxLength() * 2,
    );

    /**
     * Normalized one-time code.
     */
    private readonly normalizedValue = computed<string>(() => {
        return normalizeOtpValue(this.value(), this.normalizedMaxLength(), this.characterPattern());
    });

    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * CSS classes for the container.
     */
    protected readonly containerClass = computed<string>(() => {
        return cn(
            'relative flex min-w-0 max-w-full items-center gap-2',
            this.isDisabled() ? 'cursor-not-allowed' : 'cursor-text',
            this.className(),
        );
    });

    /**
     * CSS classes for the hidden input.
     */
    protected readonly inputClass = computed<string>(() => {
        return cn('ui-input-otp-hidden-input');
    });

    /**
     * Sets up browser autofocus and form reset once the view exists. Deferring reset preserves
     * the latest CVA value. Unsubscribing also cancels any pending reset.
     */
    public constructor() {
        // `afterNextRender` skips the server and cancels on destruction. Unlike an
        // unconditional `queueMicrotask`, it keeps autofocus away from the server DOM and
        // fields removed before the first render completes.
        afterNextRender(() => {
            if (this.autoFocus() && !this.isDisabled()) {
                this.focusInputAtIndex(this.getDefaultActiveIndexForValue(this.getValue()));
            }
        });
        afterRenderEffect((cleanup) => {
            const release = this.nativeReset.bind(
                () => this.hiddenInputRef.nativeElement.form,
                () => {
                    if (!this.hasWrittenValue) {
                        this.applyValue(this.initialValue, false);
                        this.touched.set(false);
                    }
                    // CVA and Signal Forms retain ownership of the model after a browser reset.
                    this.hiddenInputRef.nativeElement.value = this.getValue();
                    this.selectIndex(this.getDefaultActiveIndexForValue(this.getValue()), false);
                },
            );
            cleanup(release);
        });
        /**
         * Keep the input value in sync with its normalized form.
         */
        effect(() => {
            const currentValue = this.value();
            const normalized = this.normalizedValue();

            if (currentValue !== normalized) {
                this.value.set(normalized);
            }
        });

        /**
         * Keep the active slot and completion state in sync with value changes.
         */
        effect(() => {
            const value = this.normalizedValue();
            const maxLength = this.normalizedMaxLength();

            const defaultIndex = this.getDefaultActiveIndexForValue(value);

            if (!this.focused()) {
                this.activeIndex.set(defaultIndex);
            } else {
                this.activeIndex.set(clamp(this.activeIndex(), 0, Math.max(maxLength - 1, 0)));
            }

            const characterCount = Array.from(value).length;
            if (characterCount === maxLength && value !== this.lastCompletedValue()) {
                this.lastCompletedValue.set(value);
                this.completed.emit(value);
                return;
            }

            if (characterCount < maxLength && this.lastCompletedValue() !== null) {
                this.lastCompletedValue.set(null);
            }
        });
    }

    /**
     * Preserves explicit name bindings, including an empty name that excludes the field from
     * `FormData`.
     *
     * @param changes Changes to the public inputs of this control instance.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.nativeFormName.onChanges(changes);
    }

    /**
     * Connects the Signal Forms name and records the standalone value for form resets.
     */
    public ngOnInit(): void {
        this.nativeFormName.initialize();
        this.initialValue = this.getValue();
    }

    /**
     * Returns the current one-time code.
     */
    public getValue(): string {
        return this.normalizedValue();
    }

    /**
     * Returns the maximum code length.
     */
    public getMaxLength(): number {
        return this.normalizedMaxLength();
    }

    /**
     * Returns the character at the given index.
     *
     * @param index Index of this slot.
     */
    public getCharAt(index: number): string {
        return Array.from(this.getValue())[index] ?? '';
    }

    /**
     * Whether this slot is active.
     *
     * @param index Index of this slot.
     */
    public isSlotActive(index: number): boolean {
        return this.focused() && this.activeIndex() === index;
    }

    /**
     * Whether this slot contains a character.
     *
     * @param index Index of this slot.
     */
    public isSlotFilled(index: number): boolean {
        return this.getCharAt(index).length > 0;
    }

    /**
     * Whether this slot should display the simulated caret.
     *
     * @param index Index of this slot.
     */
    public hasFakeCaret(index: number): boolean {
        return this.isSlotActive(index) && !this.isSlotFilled(index);
    }

    /**
     * Focuses the root input and activates the slot.
     *
     * @param index Index of this slot.
     */
    public focusSlot(index: number): void {
        if (this.isDisabled()) {
            return;
        }

        this.focusInputAtIndex(index);
    }

    /**
     * Whether the one-time code input is disabled.
     */
    public isDisabled(): boolean {
        return this.disabled() || this.cvaDisabled();
    }

    /**
     * Whether the one-time code input is invalid.
     */
    public isInvalid(): boolean {
        return this.invalid();
    }

    /**
     * Writes the form value through CVA.
     *
     * @param value New value.
     */
    public writeValue(value: string | null): void {
        this.hasWrittenValue = true;
        // `FormField` calls CVA `writeValue` before passing pattern metadata. Normalize in an
        // effect after both operations. Otherwise the initial digits-only pattern permanently
        // strips letters before the form supplies its full array of patterns.
        this.value.set(value ?? '');
    }

    /**
     * Registers the CVA value change callback.
     *
     * @param fn Receives the updated code after a user edit.
     */
    public registerOnChange(fn: (value: string) => void): void {
        this.onChangeFn = fn;
    }

    /**
     * Registers the CVA touch callback.
     *
     * @param fn Marks the control touched when it loses focus.
     */
    public registerOnTouched(fn: () => void): void {
        this.onTouchedFn = fn;
    }

    /**
     * Applies the disabled state supplied by CVA.
     *
     * @param isDisabled Whether the form has disabled the field.
     */
    public setDisabledState(isDisabled: boolean): void {
        this.cvaDisabled.set(isDisabled);
    }

    /**
     * Handles clicks on the container.
     *
     * @param event Click that requested focus inside the control.
     */
    protected onContainerClick(event: MouseEvent): void {
        if (this.isDisabled()) {
            return;
        }

        const target = event.target;

        if (!(target instanceof HTMLElement)) {
            this.focusInputAtIndex(this.getDefaultActiveIndexForValue(this.getValue()));
            return;
        }

        if (target.closest('[data-slot="input-otp-slot"]')) {
            return;
        }

        this.focusInputAtIndex(this.getDefaultActiveIndexForValue(this.getValue()));
    }

    /**
     * Handles focus on the hidden input.
     */
    protected onInputFocus(): void {
        this.focused.set(true);
    }

    /**
     * Handles blur on the hidden input.
     */
    protected onInputBlur(): void {
        this.focused.set(false);
        this.touched.set(true);
        this.onTouchedFn?.();
        this.touch.emit();
    }

    /**
     * Handles live keyboard navigation and editing. Replayed input already contains the
     * characters typed before hydration, including any corrections.
     *
     * @param event Key press on the hidden input.
     */
    protected onInputKeydown(event: KeyboardEvent): void {
        // Preserve native input behavior for IME composition, browser selection and copy
        // shortcuts, and events that have already been canceled.
        if (
            this.isDisabled() ||
            isUiReplay(event) ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey
        ) {
            return;
        }

        // Shift with an arrow key, Home, or End extends the native selection. Selecting a
        // single slot instead would prevent users from replacing a range of characters.
        if (event.shiftKey && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
            return;
        }

        switch (event.key) {
            case 'ArrowLeft':
                event.preventDefault();
                this.selectIndex(this.activeIndex() - 1);
                return;

            case 'ArrowRight':
                event.preventDefault();
                this.selectIndex(this.activeIndex() + 1);
                return;

            case 'Home':
                event.preventDefault();
                this.selectIndex(0);
                return;

            case 'End':
                event.preventDefault();
                this.selectIndex(this.getDefaultActiveIndexForValue(this.getValue()));
                return;

            case 'Backspace':
                if (this.readonly()) return;
                event.preventDefault();
                this.handleBackspace();
                return;

            case 'Delete':
                if (this.readonly()) return;
                event.preventDefault();
                this.handleDelete();
                return;

            default:
                break;
        }

        if (Array.from(event.key).length === 1 && !this.readonly()) {
            event.preventDefault();
            this.insertTextAtActiveIndex(event.key);
        }
    }

    /**
     * Handles the standard `input` event.
     *
     * Covers autofill, mobile keyboards, and fallback handling for IME input. Keep the
     * current selection if the browser already holds the normalized value. Replayed
     * input can arrive after the visitor has selected a range to replace.
     *
     * @param event Native input event after the browser updates the field.
     */
    protected onInputInput(event: Event): void {
        if (!(event.target instanceof HTMLInputElement)) {
            return;
        }
        const input = event.target;
        if (this.isDisabled() || this.readonly()) {
            input.value = this.getValue();
            return;
        }
        if (event instanceof InputEvent && event.isComposing) {
            return;
        }
        // `input.value` is the entire value after a native edit or autofill. Inserting it again
        // at the active slot would duplicate the existing prefix and ignore deletions on
        // mobile.
        const caret = input.selectionStart ?? input.value.length;
        const nextCaret = extractOtpCharacters(
            input.value.slice(0, caret),
            this.characterPattern(),
        ).length;
        const nativeValue = input.value;
        this.applyValue(nativeValue, true);
        if (nativeValue === this.getValue()) {
            this.onNativeSelection();
        } else {
            this.selectIndex(nextCaret, false);
        }
    }

    /**
     * Inserts a live paste once. The browser has already inserted any replayed paste.
     *
     * @param event Paste event carrying the text to insert.
     */
    protected onInputPaste(event: ClipboardEvent): void {
        if (isUiReplay(event) || event.defaultPrevented || this.isDisabled() || this.readonly()) {
            return;
        }

        event.preventDefault();

        const pastedText = event.clipboardData?.getData('text') ?? '';

        if (pastedText.length === 0) {
            return;
        }

        this.insertTextAtActiveIndex(pastedText);
    }

    /**
     * Returns the default slot index for the current value.
     *
     * @param value Current value.
     * @returns Index of this slot.
     */
    private getDefaultActiveIndexForValue(value: string): number {
        const maxLength = this.getMaxLength();

        if (maxLength <= 0) {
            return 0;
        }

        const length = Array.from(value).length;
        if (length >= maxLength) {
            return maxLength - 1;
        }

        return length;
    }

    /**
     * Focuses the hidden input at the requested slot.
     *
     * @param index Index of this slot.
     */
    private focusInputAtIndex(index: number): void {
        this.hiddenInputRef.nativeElement.focus();
        this.selectIndex(index);
    }

    /** Keep the slot and native selection on the same character. */
    private selectIndex(index: number, selectCharacter = true): void {
        const input = this.hiddenInputRef.nativeElement;
        const characters = Array.from(this.getValue());
        const start = clamp(index, 0, characters.length);
        this.activeIndex.set(clamp(start, 0, Math.max(this.getMaxLength() - 1, 0)));
        const offset = characters.slice(0, start).join('').length;
        input.setSelectionRange(
            offset,
            selectCharacter ? offset + (characters[start]?.length ?? 0) : offset,
        );
    }

    /** Reflect the native selection, including Select All, in the visible slot. */
    protected onNativeSelection(): void {
        const start = this.hiddenInputRef.nativeElement.selectionStart ?? 0;
        const index = Array.from(this.getValue().slice(0, start)).length;
        this.activeIndex.set(clamp(index, 0, Math.max(this.getMaxLength() - 1, 0)));
    }

    /** Supports the form's `focus()` method without adding a tab stop. */
    public focus(options?: FocusOptions): void {
        this.hiddenInputRef.nativeElement.focus(options);
        this.selectIndex(this.getDefaultActiveIndexForValue(this.getValue()));
    }

    /**
     * Synchronizes changed text before setting the caret. Matching text retains the current
     * native selection, even when the model is still catching up with event replay.
     *
     * @param nextValue New value.
     * @param emitChange Whether to notify the form.
     */
    private applyValue(nextValue: string, emitChange: boolean): void {
        const normalized = normalizeOtpValue(
            nextValue,
            this.getMaxLength(),
            this.characterPattern(),
        );

        const changed = normalized !== this.getValue();
        this.value.set(normalized);
        // Write synchronously before `setSelectionRange`. The browser clamps the selection to
        // the current DOM value, and the OnPush template updates on the next render.
        if (this.hiddenInputRef && this.hiddenInputRef.nativeElement.value !== normalized) {
            this.hiddenInputRef.nativeElement.value = normalized;
        }

        if (emitChange && changed) {
            this.onChangeFn?.(normalized);
        }
    }

    /**
     * Inserts text starting at the active slot.
     *
     * @param rawText Text to insert.
     */
    private insertTextAtActiveIndex(rawText: string): void {
        const charsToInsert = extractOtpCharacters(rawText, this.characterPattern());

        if (charsToInsert.length === 0) {
            return;
        }

        const input = this.hiddenInputRef.nativeElement;
        const currentValue = this.getValue();
        const start = input.selectionStart ?? this.activeIndex();
        const end = input.selectionEnd ?? start;
        const prefix = currentValue.slice(0, start);
        // As with native `maxlength`, the selection counts toward the space available for
        // insertion. Truncate the inserted fragment so the existing suffix survives. Truncating
        // the combined string would drop characters from the end of the code.
        const capacity =
            this.getMaxLength() -
            Array.from(currentValue.slice(0, start) + currentValue.slice(end)).length;
        const inserted = charsToInsert.slice(0, Math.max(0, capacity));
        if (inserted.length === 0) {
            return;
        }
        this.applyValue(prefix + inserted.join('') + currentValue.slice(end), true);
        // After typing, leave the caret at the insertion point. Selecting a slot is reserved
        // for clicks and arrow keys so the next character won't overwrite the suffix.
        this.selectIndex(Array.from(prefix).length + inserted.length, false);
    }

    /**
     * Handles Backspace.
     */
    private handleBackspace(): void {
        const currentValue = this.getValue();

        if (currentValue.length === 0) {
            return;
        }

        const input = this.hiddenInputRef.nativeElement;
        const end = input.selectionEnd ?? currentValue.length;
        const selectionStart = input.selectionStart ?? end;
        const previousCharacterLength = Array.from(currentValue.slice(0, end)).at(-1)?.length ?? 0;
        const start = selectionStart === end ? Math.max(0, end - previousCharacterLength) : selectionStart;
        this.applyValue(currentValue.slice(0, start) + currentValue.slice(end), true);
        this.selectIndex(Array.from(currentValue.slice(0, start)).length, false);
    }

    /**
     * Handles Delete.
     */
    private handleDelete(): void {
        const currentValue = this.getValue();

        if (currentValue.length === 0) {
            return;
        }

        const input = this.hiddenInputRef.nativeElement;
        const start = input.selectionStart ?? this.activeIndex();
        const selectionEnd = input.selectionEnd ?? start;
        const nextCharacterLength = Array.from(currentValue.slice(start))[0]?.length ?? 0;
        const end = selectionEnd === start ? start + nextCharacterLength : selectionEnd;
        this.applyValue(currentValue.slice(0, start) + currentValue.slice(end), true);
        this.selectIndex(Array.from(currentValue.slice(0, start)).length, false);
    }
}
