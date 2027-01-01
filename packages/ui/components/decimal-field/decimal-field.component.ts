import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { UI_LOCALE, uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Injector,
    afterRenderEffect,
    booleanAttribute,
    computed,
    effect,
    forwardRef,
    inject,
    input,
    model,
    output,
    signal,
    untracked,
    viewChild,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import type {
    AbstractControl,
    ControlValueAccessor,
    ValidationErrors,
    Validator,
} from '@angular/forms';
import { FormField, type FormValueControl } from '@angular/forms/signals';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiNativeFormName } from '../../utils/native-form-name';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { mergeIds } from '../form/form.utils';
import { UiInputDirective } from '../input/input.directive';
import { UI_PRESERVE_AMOUNT_DRAFT } from './amount.tokens';
import { parseUiDecimal } from './decimal';
import type { UiDecimalRounding } from './decimal';

/**
 * Edits exact decimal text. The string model retains the user's spelling, including leading
 * zeros and unfinished input. By default blur canonicalizes valid standalone fields. Native submission uses
 * the canonical decimal and excludes invalid drafts. No binary floating-point conversion occurs.
 */
@Component({
    selector: 'ui-decimal-field',
    imports: [UiDraftValueDirective, UiInputDirective],
    exportAs: 'uiDecimalField',
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiDecimalFieldComponent),
            multi: true,
        },
        {
            provide: NG_VALIDATORS,
            useExisting: forwardRef(() => UiDecimalFieldComponent),
            multi: true,
        },
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiDecimalFieldComponent) },
    ],
    host: {
        'data-slot': 'decimal-field',
        class: 'block min-w-0 flex-1',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-describedby]': 'null',
        '[attr.aria-labelledby]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <input
            uiInput
            #editor
            type="text"
            dir="ltr"
            inputmode="decimal"
            class="tabular-nums"
            [id]="controlId()"
            [attr.form]="formId()"
            [uiDraftValue]="text()"
            [attr.aria-label]="ariaLabel()"
            [attr.aria-labelledby]="labelledBy()"
            [attr.aria-describedby]="describedBy()"
            [invalid]="isInvalid()"
            [disabled]="isDisabled()"
            [readOnly]="readonly()"
            [required]="isRequired()"
            (compositionstart)="beginComposition()"
            (compositionend)="finishComposition(editor)"
            (input)="edit(editor, $event)"
            (blur)="commit(editor)"
        />
        <input
            type="hidden"
            [attr.name]="nativeName() || null"
            [attr.form]="formId()"
            [value]="canonicalValue()"
            [disabled]="isDisabled() || error() !== null || composing()"
        />
    `,
})
export class UiDecimalFieldComponent
    implements
        OnInit,
        OnChanges,
        ControlValueAccessor,
        FormValueControl<string>,
        Validator,
        UiFormControlBridge
{
    private readonly region = inject(UI_LOCALE);
    private readonly separator = computed(() => {
        const locale = this.region().locale;
        if (!locale) return '.';
        return new Intl.NumberFormat(locale).formatToParts(1.1).find((part) => part.type === 'decimal')?.value ?? '.';
    });
    private readonly injector = inject(Injector);
    private control: NgControl | null = null;
    private compositionSource: string | undefined;
    private readonly fallback = inject(UiIdGenerator).getId('ui-decimal-');
    private readonly editor = viewChild.required<ElementRef<HTMLInputElement>>('editor');
    private readonly scheduler = new UiNativeResetScheduler();
    private readonly bridge = signal<UiFormControlState | null>(null);
    private readonly cvaDisabled = signal(false);
    private readonly cvaText = signal<string | undefined>(undefined);
    private initial = '';
    private change?: (text: string) => void;
    private onTouched?: () => void;
    private revalidate?: () => void;

    /**
     * Editable decimal text. Blank is the default, and a pending decimal point remains editable.
     */
    readonly value = model('');
    /**
     * Normalize complete values on blur. Defaults to true for standalone decimals and false
     * inside an amount field so opening its unit selector preserves the entire edit.
     */
    readonly normalizeOnBlur = input(!inject(UI_PRESERVE_AMOUNT_DRAFT, { optional: true }), {
        transform: booleanAttribute,
    });
    /**
     * Maximum significant whole and fractional digits combined, from 1 to 1000. Defaults to 38.
     */
    readonly precision = input(38);
    /**
     * Places reserved for the fractional part, from zero to precision. Defaults to 18.
     */
    readonly scale = input(18);
    /**
     * Reject excess places unless the caller explicitly opts into rounding.
     */
    readonly rounding = input<UiDecimalRounding>('reject');
    /**
     * Inclusive lower limit as a decimal string, applied after any rounding.
     */
    readonly minimum = input<string | null>(null);
    /**
     * Inclusive upper limit as a decimal string, applied after any rounding.
     */
    readonly maximum = input<string | null>(null);
    /**
     * Native control name. Signal Forms supplies the field path when omitted.
     */
    readonly name = input('');
    private readonly formName = new UiNativeFormName(this.name);
    protected readonly nativeName = this.formName.value;
    /**
     * ID of the visible text input. The form bridge can provide its own ID.
     */
    readonly id = input<string | null>(null);
    /**
     * Optional external form owner.
     */
    readonly formId = input<string | null>(null, { alias: 'form' });
    /**
     * Name the editor directly if there is no associated label.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    /**
     * References to labels, merged with those from the form bridge.
     */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });
    /**
     * References to descriptions, merged with those from the form bridge.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });
    /**
     * Omit the control from validation and native submission.
     */
    readonly disabled = input(false, { transform: booleanAttribute });
    /**
     * Keep valid values available for submission while preventing edits.
     */
    readonly readonly = input(false, { transform: booleanAttribute });
    /**
     * Require a complete value instead of accepting an empty field.
     */
    readonly required = input(false, { transform: booleanAttribute });
    /**
     * External error state independent of local decimal rules.
     */
    readonly invalid = input(false, { transform: booleanAttribute });
    /**
     * Localizable native validity message for invalid or out-of-range decimal text.
     */
    readonly invalidText = input(
        $localize`:@@ui.decimal.invalid:Enter a decimal within the allowed range.`,
    );
    protected readonly localizedInvalidText = uiLabel(this.invalidText, 'ui.decimal.invalid', 'Enter a decimal within the allowed range.', 'Введите десятичное число в допустимом диапазоне.');
    /**
     * Interaction state shared with Signal Forms.
     */
    readonly touched = model(false);
    /**
     * Emits when the native text input loses focus.
     */
    readonly touch = output<void>();

    protected readonly composing = signal(false);
    protected readonly text = computed(() => this.cvaText() ?? this.value());
    protected readonly controlId = computed(() => this.bridge()?.id ?? this.id() ?? this.fallback);
    protected readonly isRequired = computed(() => this.required() || !!this.bridge()?.required);
    protected readonly isDisabled = computed(
        () => this.disabled() || this.cvaDisabled() || !!this.bridge()?.disabled,
    );
    protected readonly labelledBy = computed(() =>
        mergeIds(this.ariaLabelledBy(), this.bridge()?.labelledBy),
    );
    protected readonly describedBy = computed(() =>
        mergeIds(this.ariaDescribedBy(), this.bridge()?.describedBy),
    );
    // The bridge applies validation timing and pending state. Standalone fields use blur.
    protected readonly isInvalid = computed(() => {
        if (this.invalid()) return true;
        const bridge = this.bridge();
        if (bridge?.invalid) return true;
        if (bridge && this.control) return false;
        return this.touched() && !this.composing() && this.error() !== null;
    });

    private readonly rules = computed(() => ({
        precision: this.precision(),
        scale: this.scale(),
        rounding: this.rounding(),
        minimum: this.minimum(),
        maximum: this.maximum(),
    }));

    /**
     * Parsed draft for application-side validation, including Signal Forms validators.
     */
    readonly result = computed(() => parseUiDecimal(this.text(), this.rules()));
    /**
     * The validated native value. Inspect result before using this string in application logic.
     */
    readonly canonicalValue = computed(() => {
        const result = this.result();
        return result.kind === 'valid' ? result.value : '';
    });
    private readonly error = computed(() => {
        const kind = this.result().kind;
        if (kind === 'valid' || this.isDisabled()) return null;
        if (kind === 'empty') return this.isRequired() ? 'required' : null;
        return kind;
    });

    /**
     * Syncs custom validity and form owner after rendering. A cancelled native reset never
     * overwrites the draft and Angular-managed controls retain the form owner's reset value.
     */
    constructor() {
        afterRenderEffect(() => {
            const field = this.editor().nativeElement;
            const error = this.error();
            field.setCustomValidity(error && error !== 'required' ? this.localizedInvalidText() : '');
        });
        afterRenderEffect((cleanup) => {
            this.formId();
            const field = this.editor().nativeElement;
            const signalField = this.injector.get(FormField<string>, null, { self: true });
            cleanup(
                this.scheduler.bind(
                    () => field.form,
                    () => {
                        if (this.cvaText() === undefined && !signalField) {
                            this.value.set(this.initial);
                        }
                        this.reset();
                        field.value = this.text();
                    },
                    field,
                ),
            );
        });
        // Angular Forms already validates each write. Request another pass only when the
        // rules themselves change, so a single edit cannot emit twice through valueChanges.
        let initialized = false;
        effect(() => {
            this.rules();
            this.isRequired();
            this.disabled();
            this.localizedInvalidText();
            if (initialized) untracked(() => this.revalidate?.());
            initialized = true;
        });
    }

    /**
     * Tracks explicitly supplied names, including the empty string.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.formName.onChanges(changes);
    }

    /**
     * Resolves Signal Forms only after the value accessor has been initialized.
     */
    ngOnInit(): void {
        this.formName.initialize();
        this.control = this.injector.get(NgControl, null, { self: true });
        this.initial = this.text();
    }

    /**
     * Remember the owner value so a delayed composition cannot overwrite a newer model write.
     */
    protected beginComposition(): void {
        this.compositionSource = this.text();
        this.composing.set(true);
    }

    /**
     * Accept the committed input once. Restore the owner's text if the composition was superseded.
     */
    protected finishComposition(editor: HTMLInputElement): void {
        const source = this.compositionSource;
        this.compositionSource = undefined;
        this.composing.set(false);
        if (
            source !== this.text() ||
            this.readonly() ||
            this.isDisabled() ||
            editor.matches(':disabled')
        ) {
            editor.value = this.text();
            return;
        }
        this.edit(editor);
    }

    /**
     * Preserves the draft exactly as entered, including trailing zeros and a pending sign.
     */
    protected edit(editor: HTMLInputElement, event?: Event): void {
        if (this.composing() || (event && 'isComposing' in event && event.isComposing)) return;
        if (this.readonly() || this.isDisabled() || editor.matches(':disabled')) return;
        const separator = this.separator();
        this.update(separator === '.' ? editor.value : editor.value.replace(separator, '.'));
    }

    /**
     * Commits only complete values and leaves malformed text intact for correction.
     */
    protected commit(editor: HTMLInputElement): void {
        if (this.isDisabled() || editor.matches(':disabled')) return;
        if (
            this.normalizeOnBlur() &&
            !this.readonly() &&
            !this.composing() &&
            this.result().kind === 'valid'
        ) {
            this.update(this.canonicalValue());
        }
        this.touched.set(true);
        this.touch.emit();
        this.onTouched?.();
    }

    /**
     * Separates a CVA-controlled value from two-way and Signal Forms bindings.
     */
    private update(text: string): void {
        if (this.text() === text) return;
        if (this.cvaText() === undefined) this.value.set(text);
        else this.cvaText.set(text);
        this.change?.(text);
    }

    /**
     * Routes the form's focus request to the text editor.
     */
    focus(options?: FocusOptions): void {
        this.editor().nativeElement.focus(options);
    }

    /**
     * Clears interaction state while the form owner controls the reset value.
     */
    reset(): void {
        this.compositionSource = undefined;
        this.composing.set(false);
        this.touched.set(false);
    }

    /**
     * Receives external writes without forwarding them to either value output. A reset clears
     * the form's touched flag before this callback, while a regular edit keeps that flag.
     */
    writeValue(value: unknown): void {
        this.cvaText.set(typeof value === 'string' ? value : '');
        if (this.control?.untouched) this.reset();
    }

    /**
     * Registers the Angular Forms callback for accepted edits.
     */
    registerOnChange(callback: (value: string) => void): void {
        this.change = callback;
    }

    /**
     * Registers the Angular Forms blur notification.
     */
    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    /**
     * Changes the form-owned disabled state independently of the explicit input.
     */
    setDisabledState(disabled: boolean): void {
        this.cvaDisabled.set(disabled);
    }

    /**
     * Validate the committed Angular value. With updateOn set to blur or submit, a pending
     * draft affects native validity immediately but cannot invalidate the previous model.
     * Direct calls without a control inspect the current draft.
     */
    validate(control?: AbstractControl<unknown>): ValidationErrors | null {
        // Angular revalidates on enable before forwarding setDisabledState(false) to the view.
        const disabled = control ? control.disabled || this.disabled() : this.isDisabled();
        if (disabled) return null;
        const value = control ? control.value : this.text();
        const kind =
            typeof value === 'string' || value == null
                ? parseUiDecimal(value ?? '', this.rules()).kind
                : 'invalid';
        if (kind === 'valid') return null;
        if (kind === 'empty') return this.isRequired() ? { required: true } : null;
        return { decimal: this.localizedInvalidText(), decimalReason: kind };
    }

    /**
     * Requests revalidation when a dynamic constraint affects validity.
     */
    registerOnValidatorChange(callback: () => void): void {
        this.revalidate = callback;
    }

    /**
     * Links labels, errors and constraints on the outer form item to the visible editor.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.bridge.set(state);
    }
}
