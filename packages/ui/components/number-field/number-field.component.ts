import { isUiReplay } from '../../utils/activation';
import { uiLabel, UI_LOCALE, injectUiText, UiRegionBindings } from '../../utils/locale';
import { LOCALE_ID } from '@angular/core';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    PendingTasks,
    afterRenderEffect,
    booleanAttribute,
    computed,
    contentChildren,
    effect,
    forwardRef,
    inject,
    input,
    linkedSignal,
    model,
    output,
    signal,
    untracked,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR } from '@angular/forms';
import type {
    AbstractControl,
    ControlValueAccessor,
    ValidationErrors,
    Validator,
} from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';
import { cn } from '../../utils/cn';
import { UiDeferredActionScheduler } from '../../utils/deferred-action';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiNativeDisabledState } from '../../utils/native-disabled';
import { UiNativeFormName } from '../../utils/native-form-name';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { mergeIds } from '../form/form.utils';
import type { UiInputSize } from '../input/input.types';
import { UI_NUMBER_FIELD } from './number-field.context';
import type { UiNumberFieldContext } from './number-field.context';
import { UiNumberFieldGroupComponent } from './number-field-group.component';
import { UiNumberFieldInputDirective } from './number-field-input.directive';
import {
    UiNumberFieldDecrementDirective,
    UiNumberFieldIncrementDirective,
} from './number-field-step.directive';
import type {
    UiNumberFieldChangeEvent,
    UiNumberFieldChangeSource,
    UiNumberFieldFormatOptions,
    UiNumberFieldParseResult,
} from './number-field.types';
import {
    UiNumberFieldNumberFormat,
    numberFieldStepMismatch,
    stepNumberFieldValue,
} from './number-field.utils';

/**
 * Distinguish typed input from formatted model text. `Intl` can round values or omit a digit for
 * one. Never parse that presentation again on validation, submit, or blur.
 */
interface NumberFieldDraft {
    readonly text: string;
    readonly raw: boolean;
}

/**
 * Defer the switch from display to editing once per focus session. Keep the original draft
 * reference to avoid overwriting subsequent typing or programmatic updates.
 */
interface NumberFieldFocusRequest {
    readonly input: HTMLInputElement;
    readonly draft: NumberFieldDraft;
    readonly complete: () => void;
}

/**
 * Accepts only a finite number or a nonempty numeric HTML constraint attribute.
 */
function optionalFiniteNumber(value: unknown): number | undefined {
    if (typeof value !== 'number' && typeof value !== 'string') return undefined;
    if (typeof value === 'string' && value.trim() === '') return undefined;
    const number = Number(value);
    return Number.isFinite(number) ? number : undefined;
}

/**
 * Localized number editor with one model for default and custom layouts. A counter centers the
 * value between its buttons. Without buttons, text starts at the field's leading edge. When a limit
 * disables the focused button, return focus to the editor for arrow navigation. Native forms, CVA,
 * and Signal Forms receive numbers in model units. The server and browser use the same locale from
 * `LOCALE_ID` or the explicit input.
 */
@Component({
    selector: 'ui-number-field',
    exportAs: 'uiNumberField',
    imports: [
        UiNumberFieldGroupComponent,
        UiNumberFieldInputDirective,
        UiNumberFieldDecrementDirective,
        UiNumberFieldIncrementDirective,
    ],
    providers: [
        { provide: UI_NUMBER_FIELD, useExisting: forwardRef(() => UiNumberFieldComponent) },
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiNumberFieldComponent) },
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiNumberFieldComponent),
            multi: true,
        },
        {
            provide: NG_VALIDATORS,
            useExisting: forwardRef(() => UiNumberFieldComponent),
            multi: true,
        },
    ],
    template: `
        <ng-content />
        @if (!customInput()) {
            <ui-number-field-group>
                @if (showButtons()) {
                    <button uiNumberFieldDecrement class="border-e border-input">
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 16 16"
                            class="size-[var(--ui-input-svg-size,1rem)]"
                        >
                            <path
                                d="M2.5 8h11"
                                stroke="currentColor"
                                stroke-width="1.5"
                                stroke-linecap="round"
                            />
                        </svg>
                    </button>
                }
                <input
                    uiNumberFieldInput
                    [class]="
                        showButtons() ? 'px-1 text-center font-medium tabular-nums' : 'tabular-nums'
                    "
                />
                @if (showButtons()) {
                    <button uiNumberFieldIncrement class="border-s border-input">
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 16 16"
                            class="size-[var(--ui-input-svg-size,1rem)]"
                        >
                            <path
                                d="M2.5 8h11M8 2.5v11"
                                stroke="currentColor"
                                stroke-width="1.5"
                                stroke-linecap="round"
                            />
                        </svg>
                    </button>
                }
            </ui-number-field-group>
        }
        <input
            type="hidden"
            data-slot="number-field-value"
            [attr.name]="nativeName() || null"
            [attr.form]="formId()"
            [value]="canonicalValue()"
            [disabled]="isDisabled()"
        />
    `,
    host: {
        'data-slot': 'number-field',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-labelledby]': 'null',
        '[attr.aria-describedby]': 'null',
        '[attr.data-size]': 'size()',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.data-readonly]': 'readonly() ? "true" : null',
        '[attr.data-invalid]': 'isInvalid() ? "true" : null',
        '[class]': 'hostClass()',
        '(focusout)': 'handleFocusOut($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiNumberFieldComponent
    implements
        ControlValueAccessor,
        FormValueControl<number | null>,
        Validator,
        UiFormControlBridge,
        UiNumberFieldContext,
        OnInit,
        OnChanges
{
    private readonly regional = new UiRegionBindings();
    private readonly region = inject(UI_LOCALE);
    private readonly regionalFormat = computed(() => {
        const options = this.formatOptions();
        const currency = this.region().currency;
        return options.style === 'currency' && !options.currency && currency ? { ...options, currency } : options;
    });
    private readonly translateUi = injectUiText();
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly destroyRef = inject(DestroyRef);
    private readonly pendingTasks = inject(PendingTasks);
    private pendingFocus: NumberFieldFocusRequest | null = null;
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-number-field-');
    private readonly activeInput = signal<HTMLInputElement | null>(null);
    private readonly formState = signal<UiFormControlState | null>(null);
    private readonly cvaDisabled = signal(false);
    private readonly focused = signal(false);
    private readonly composing = signal(false);
    private readonly edited = signal(false);
    private readonly writtenInvalid = signal(false);
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly deferredStep = new UiDeferredActionScheduler();
    private readonly nativeDisabled = new UiNativeDisabledState(
        () => this.activeInput(),
        () => this.composing.set(false),
    );
    private hasValueBinding = false;
    private hasWrittenValue = false;
    private initialValue: number | null = null;
    private onChange: (value: number | null) => void = () => {};
    private onTouched: () => void = () => {};
    private onValidatorChange: () => void = () => {};

    /**
     * Numeric model value. Native forms submit a canonical ASCII number without `Intl` formatting.
     */
    readonly value = model<number | null>(null);
    /**
     * Initial value and native reset target for a standalone field.
     */
    readonly defaultValue = input<number | null | undefined>(undefined);
    /**
     * Field name compatible with optional Signal Forms metadata and an explicit `name=""`.
     */
    readonly name = input('');
    private readonly nativeFormName = new UiNativeFormName(this.name);
    protected readonly nativeName = this.nativeFormName.value;
    /**
     * Associates the visible and canonical inputs with an external form by ID.
     */
    readonly formId = input<string | null>(null, { alias: 'form' });
    /**
     * ID of the native input. The wrapper never duplicates it.
     */
    readonly id = input<string | null>(null);
    /**
     * Locale shared by SSR and hydration, independent of `navigator`.
     */
    readonly locale = input(inject(LOCALE_ID));
    protected readonly effectiveLocale = this.regional.resolve('locale', this.locale, (region) => region.locale);
    /**
     * Standard decimal, currency, percent, and unit options. Display rounding leaves the model
     * unchanged.
     */
    readonly formatOptions = input<UiNumberFieldFormatOptions>({});
    /**
     * Frame and button sizes follow the InputGroup scale.
     */
    readonly size = input<UiInputSize>('default');
    /**
     * Disables editing and omits the canonical value from `FormData`.
     */
    readonly disabled = input(false, { transform: booleanAttribute });
    /**
     * Prevents typing and stepping while preserving focus, copying, and form submission.
     */
    readonly readonly = input(false, { transform: booleanAttribute });
    /**
     * Required state shared by native validation, the field validator, and optional Signal Forms
     * metadata.
     */
    readonly required = input(false, { transform: booleanAttribute });
    /**
     * An external error leaves both the draft and numeric model unchanged.
     */
    readonly invalid = input(false, { transform: booleanAttribute });
    /**
     * Lower bound in model units. `undefined` leaves room for an optional Signal Forms `min`.
     */
    readonly min = input<number | undefined, unknown>(undefined, {
        transform: optionalFiniteNumber,
    });
    /**
     * Upper bound in model units. Validation and stepping apply only finite bounds.
     */
    readonly max = input<number | undefined, unknown>(undefined, {
        transform: optionalFiniteNumber,
    });
    /**
     * Positive step size. `any` disables step validation and uses one for step actions.
     */
    readonly step = input<number | 'any'>(1);
    /**
     * Shows the default buttons. Projected layouts control their own parts.
     */
    readonly showButtons = input(true, { transform: booleanAttribute });
    /**
     * A placeholder supplements the accessible name without replacing it.
     */
    readonly placeholder = input('');
    /**
     * Native hint for browser autofill.
     */
    readonly autocomplete = input<string | null>(null);
    /**
     * Suggests an on-screen keyboard while keeping signs and fractions valid for parsing.
     */
    readonly inputMode = input<'decimal' | 'numeric'>('decimal');
    /**
     * Accessible name for the focusable input when no native `label[for]` is present.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    /**
     * Combines custom labeling with labels from the form control bridge.
     */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });
    /**
     * Links descriptions and validation errors to the native input.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });
    /**
     * Localized increment label. Override it to include the field's unit.
     */
    readonly incrementLabel = input($localize`:@@ui.numberField.increment:Увеличить значение`);
    /**
     * Localized decrement label independent of the decorative minus icon.
     */
    readonly decrementLabel = input($localize`:@@ui.numberField.decrement:Уменьшить значение`);
    readonly localizedIncrement = uiLabel(this.incrementLabel, 'ui.numberField.increment', 'Increase value');
    readonly localizedDecrement = uiLabel(this.decrementLabel, 'ui.numberField.decrement', 'Decrease value');
    /**
     * Root classes leave the layout and semantics of child elements intact.
     */
    readonly className = input('', { alias: 'class' });
    /**
     * Separate touched state and blur event for Signal Forms.
     */
    readonly touched = model(false);
    /**
     * Notifies the form only when focus leaves the entire field.
     */
    readonly touch = output<void>();
    /**
     * Identifies the source of a committed user change. `writeValue` emits no event.
     */
    readonly valueChangeDetails = output<UiNumberFieldChangeEvent>();
    private readonly projectedInputs = contentChildren(UiNumberFieldInputDirective, {
        descendants: true,
    });
    protected readonly customInput = computed(() =>
        this.projectedInputs().some((input) => input.isOwnedBy(this)),
    );
    readonly minimum = this.min;
    readonly maximum = this.max;
    readonly inputId = computed(() => this.formState()?.id ?? this.id() ?? this.fallbackId);
    readonly describedBy = computed(() =>
        mergeIds(this.formState()?.describedBy, this.ariaDescribedBy()),
    );
    readonly labelledBy = computed(() =>
        mergeIds(this.formState()?.labelledBy, this.ariaLabelledBy()),
    );
    readonly isDisabled = computed(
        () =>
            this.disabled() ||
            this.cvaDisabled() ||
            this.formState()?.disabled === true ||
            this.nativeDisabled.isDisabled(),
    );
    readonly isRequired = computed(() => this.required() || this.formState()?.required === true);
    private readonly numericValue = computed(() =>
        Number.isFinite(this.value()) ? this.value() : null,
    );
    private readonly formatState = computed(() => {
        try {
            return {
                formatter: new UiNumberFieldNumberFormat(this.effectiveLocale(), this.regionalFormat()),
                invalid: false,
            };
        } catch {
            return { formatter: new UiNumberFieldNumberFormat('en-US'), invalid: true };
        }
    });
    private readonly draft = linkedSignal<NumberFieldDraft>(() => {
        const readonly = this.readonly();
        const value = this.numericValue();
        const raw = untracked(this.focused) && !readonly;
        return { text: this.formatModelValue(value, raw), raw };
    });
    readonly displayValue = computed(() => this.draft().text);
    readonly inputState = computed<UiNumberFieldParseResult>(() => {
        const draft = this.draft();
        if (draft.raw) return this.formatState().formatter.parse(draft.text);
        const value = this.numericValue();
        return value === null ? { kind: 'empty', value: null } : { kind: 'valid', value };
    });
    private readonly effectiveStep = computed(() =>
        typeof this.step() === 'number' && Number.isFinite(this.step()) && Number(this.step()) > 0
            ? Number(this.step())
            : 1,
    );
    /**
     * Pasting `12,` leaves an uncommitted draft that Enter can finalize. Step from that same value
     * without emitting an intermediate form event.
     */
    private readonly stepOrigin = computed(() => {
        if (this.inputState().kind === 'incomplete') {
            const completed = this.formatState().formatter.parse(this.draft().text, true);
            if (completed.kind === 'valid') return completed.value;
        }
        return this.numericValue();
    });
    /**
     * Recalculate the highest valid step only when constraints change. A step of 3 from zero stops
     * at 9 for a maximum of 10. Manual entry, ARIA, and range checks still use the original
     * maximum.
     */
    private readonly stepMaximum = computed(() => {
        const max = this.max();
        if (max === undefined || this.step() === 'any') return max;
        const step = this.effectiveStep();
        const min = this.min();
        if (!numberFieldStepMismatch(max, step, min)) return max;
        return stepNumberFieldValue(max, -1, step, min, max) ?? max;
    });
    private readonly validationErrors = computed<ValidationErrors | null>(() => {
        if (this.isDisabled() || this.composing()) return null;
        if (
            this.formatState().invalid ||
            (this.min() !== undefined &&
                this.max() !== undefined &&
                Number(this.min()) > Number(this.max()))
        )
            return { numberConfiguration: true };
        const state = this.inputState();
        if (
            this.writtenInvalid() ||
            (this.value() !== null && !Number.isFinite(this.value())) ||
            state.kind === 'invalid' ||
            state.kind === 'incomplete'
        )
            return { number: true };
        const value = this.numericValue();
        if (value === null) return this.isRequired() ? { required: true } : null;
        const minimum = this.min();
        const maximum = this.max();
        if (minimum !== undefined && value < minimum)
            return { min: { min: minimum, actual: value } };
        if (maximum !== undefined && value > maximum)
            return { max: { max: maximum, actual: value } };
        return this.step() !== 'any' &&
            numberFieldStepMismatch(value, this.effectiveStep(), minimum)
            ? { step: { step: this.effectiveStep(), actual: value } }
            : null;
    });
    readonly validationMessage = computed(() => {
        const errors = this.validationErrors();
        if (!errors) return '';
        if (errors['required']) return this.translateUi('ui.numberField.required', $localize`:@@ui.numberField.required:Заполните это поле.`, 'Enter a value.');
        if (errors['min'])
            return this.translateUi('ui.numberField.min', $localize`:@@ui.numberField.min:Значение меньше допустимого минимума.`, 'Value is below the minimum.');
        if (errors['max'])
            return this.translateUi('ui.numberField.max', $localize`:@@ui.numberField.max:Значение больше допустимого максимума.`, 'Value exceeds the maximum.');
        if (errors['step'])
            return this.translateUi('ui.numberField.step', $localize`:@@ui.numberField.step:Значение не соответствует допустимому шагу.`, 'Value does not match the step.');
        if (errors['numberConfiguration'])
            return this.translateUi('ui.numberField.configuration', $localize`:@@ui.numberField.configuration:Проверьте настройки числового поля.`, 'Check the number field settings.');
        return this.translateUi('ui.numberField.invalid', $localize`:@@ui.numberField.invalid:Введите число в указанном формате.`, 'Enter a number in the specified format.');
    });
    readonly isInvalid = computed(
        () =>
            this.invalid() ||
            this.formState()?.invalid === true ||
            ((this.edited() || this.touched()) && this.validationErrors() !== null),
    );
    readonly ariaValue = computed(() =>
        this.inputState().kind === 'valid' ? this.numericValue() : null,
    );
    readonly ariaValueText = computed(() => {
        const value = this.ariaValue();
        return value === null ? null : this.formatState().formatter.format(value);
    });
    protected readonly canonicalValue = computed(() => {
        const state = this.inputState();
        const value = this.numericValue();
        return state.kind === 'invalid' || state.kind === 'incomplete' || value === null
            ? ''
            : String(value);
    });
    /**
     * Whether the current draft can increment before blur clamps it to the range.
     */
    readonly canIncrement = computed(() => this.nextStep(1) !== null);
    /**
     * Whether the current step grid and lower bound allow a decrement.
     */
    readonly canDecrement = computed(() => this.nextStep(-1) !== null);
    protected readonly hostClass = computed(() =>
        cn('flex min-w-0 flex-col gap-2', this.className()),
    );

    /**
     * Registers native reset in the browser only and notifies validators when constraints change.
     */
    constructor() {
        this.destroyRef.onDestroy(() => this.cancelFocusEdit());
        afterRenderEffect((cleanup) => {
            this.formId();
            const input = this.activeInput();
            if (!input) return;
            cleanup(
                this.nativeReset.bind(
                    () => input.form,
                    () => {
                        if (!this.hasWrittenValue) this.commit(this.initialValue, 'reset', null);
                        this.reset();
                    },
                ),
            );
        });
        effect(() => {
            this.validationErrors();
            untracked(() => this.onValidatorChange());
        });
    }

    /**
     * Records explicit `name` and `value` bindings before applying model defaults.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.regional.update(changes);
        this.nativeFormName.onChanges(changes);
        if ('value' in changes) this.hasValueBinding = true;
    }

    /**
     * Initializes the default value and lazy Signal Forms name once directives exist.
     */
    ngOnInit(): void {
        this.nativeFormName.initialize();
        if (!this.hasWrittenValue && !this.hasValueBinding && this.defaultValue() !== undefined)
            this.value.set(this.defaultValue() ?? null);
        this.initialValue = this.numericValue();
    }

    /**
     * Registers the sole native input. Cleanup preserves any newer registration.
     */
    registerInput(element: HTMLInputElement): () => void {
        this.activeInput.set(element);
        return () => {
            if (this.activeInput() === element) {
                this.cancelFocusEdit();
                this.activeInput.set(null);
            }
        };
    }

    /**
     * Preserves the original draft and emits only complete finite numbers or an empty value.
     * Restore the draft after committing to retain zeros, the separator, and the caret while
     * typing.
     */
    handleInput(event: Event): void {
        const input = this.activeInput();
        if (!input || event.target !== input) return;
        if (this.interactionBlocked()) {
            input.value = this.draft().text;
            return;
        }
        this.cancelFocusEdit();
        const text = input.value;
        this.edited.set(true);
        if (!this.composing() && !('isComposing' in event && event.isComposing === true)) {
            const result = this.formatState().formatter.parse(text);
            if (result.kind === 'valid' || result.kind === 'empty')
                this.commit(result.value, 'input', event);
        }
        this.draft.set({ text, raw: true });
    }

    /**
     * Keep intermediate IME text in the draft and parse the number only after `compositionend`.
     */
    handleComposition(composing: boolean, event: CompositionEvent): void {
        if (this.interactionBlocked()) return;
        if (composing) this.cancelFocusEdit();
        this.composing.set(composing);
        if (!composing) this.handleInput(event);
    }

    /**
     * Removes grouping and display rounding after native focus and selection complete. Chromium
     * fires focus within `select()` before the final range exists. Changing the draft or DOM during
     * dispatch would break selection.
     */
    handleInputFocus(): void {
        this.cancelFocusEdit();
        if (this.isDisabled() || this.nativeDisabled.isDisabled()) return;
        this.focused.set(true);
        if (this.readonly() || this.composing()) return;
        const state = this.inputState();
        if (this.edited() && (state.kind === 'invalid' || state.kind === 'incomplete')) return;
        const input = this.activeInput();
        if (!input) return;
        const request: NumberFieldFocusRequest = {
            input,
            draft: this.draft(),
            complete: this.pendingTasks.add(),
        };
        this.pendingFocus = request;
        queueMicrotask(() => this.finishFocusEdit(request));
    }

    /**
     * Ends composition and formats a valid draft while leaving invalid input available for
     * correction.
     */
    handleInputBlur(event: FocusEvent): void {
        this.cancelFocusEdit();
        this.focused.set(false);
        this.composing.set(false);
        this.commitDraft(event);
    }

    /**
     * Arrows move one step and Page Up or Page Down move ten. Home and End choose the outermost
     * valid steps. Leave Shift+Home and Shift+End text selection, system shortcuts, and IME to the
     * browser. Enter commits before submission. Ignore replayed keys so an earlier step cannot
     * overwrite the final native draft.
     *
     * @param event Key press in the number editor.
     */
    handleKeydown(event: KeyboardEvent): void {
        if (
            isUiReplay(event) ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            this.composing() ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            (event.shiftKey && (event.key === 'Home' || event.key === 'End')) ||
            this.interactionBlocked()
        )
            return;
        const increment = event.key === 'ArrowUp' || event.key === 'PageUp';
        const decrement = event.key === 'ArrowDown' || event.key === 'PageDown';
        if (increment || decrement) {
            event.preventDefault();
            this.stepValue(
                increment ? 1 : -1,
                'keyboard',
                event,
                event.key.startsWith('Page') ? 10 : 1,
            );
            return;
        }
        let bound: number | undefined;
        if (event.key === 'Home') bound = this.min();
        if (event.key === 'End') bound = this.stepMaximum();
        if (bound !== undefined) {
            event.preventDefault();
            this.edited.set(true);
            this.commit(bound, 'keyboard', event);
            this.draft.set({ text: this.formatState().formatter.formatEditable(bound), raw: true });
            return;
        }
        if (event.key === 'Enter') this.commitDraft(event);
    }

    /**
     * Uses the same stepping rules as the buttons. If a draft is temporarily out of bounds, an
     * arrow must never move in the opposite direction.
     *
     * @param direction Direction of the step.
     * @param source Origin of the model change.
     * @param event User event for DOM actions.
     * @param count Number of steps, including Page Up and Page Down jumps.
     */
    stepValue(
        direction: 1 | -1,
        source: UiNumberFieldChangeSource,
        event: Event | null,
        count = 1,
    ): void {
        if (this.interactionBlocked() || this.composing()) return;
        const value = this.nextStep(direction, count);
        if (value === null) return;
        this.cancelFocusEdit();
        this.edited.set(true);
        this.commit(value, source, event);
        this.setFormattedDraft(value);
    }

    /**
     * Waits for click dispatch to finish so cancellation, reset, and `writeValue` can take effect.
     * At a limit, restore focus before the button disables unless the user already moved it.
     *
     * @param direction Direction of the activated button.
     * @param event Button event whose `currentTarget` exists only during dispatch.
     */
    requestStep(direction: 1 | -1, event: MouseEvent): void {
        const button = event.currentTarget;
        this.deferredStep.schedule(
            event,
            /**
             * Recheck focus after notifying the form. A change handler may have focused another
             * element or disabled the entire field.
             */
            () => {
                this.stepValue(direction, direction > 0 ? 'increment' : 'decrement', event);
                if (!(button instanceof HTMLButtonElement) || !button.matches(':focus')) return;
                const canRepeat = direction > 0 ? this.canIncrement() : this.canDecrement();
                if (!canRepeat && !this.interactionBlocked()) this.focus({ preventScroll: true });
            },
        );
    }

    /**
     * Clamps only to `min` and `max` on blur or Enter. A step mismatch remains a native validation
     * error. `Intl` display rounding never changes the final model value.
     */
    private commitDraft(event: Event): void {
        if (this.interactionBlocked()) return;
        const draft = this.draft();
        const result = draft.raw
            ? this.formatState().formatter.parse(draft.text, true)
            : this.inputState();
        if (result.kind !== 'valid' && result.kind !== 'empty') return;
        const value =
            result.value === null
                ? null
                : Math.min(this.max() ?? Infinity, Math.max(this.min() ?? -Infinity, result.value));
        this.commit(value, 'blur', event);
        this.setFormattedDraft(value);
    }

    /**
     * Marks the field touched only after focus leaves the entire NumberField, including its
     * buttons.
     */
    protected handleFocusOut(event: FocusEvent): void {
        const next = event.relatedTarget;
        if (next instanceof Node && this.element.contains(next)) return;
        this.touched.set(true);
        this.touch.emit();
        this.onTouched();
    }

    /**
     * Focuses the native spinbutton directly, bypassing the display wrapper.
     */
    focus(options?: FocusOptions): void {
        this.activeInput()?.focus(options);
    }
    /**
     * Resets only the draft and touched state after the form owner writes the model.
     */
    reset(): void {
        this.cancelFocusEdit();
        this.deferredStep.cancelPending();
        this.edited.set(false);
        this.touched.set(false);
        this.composing.set(false);
        this.writtenInvalid.set(false);
        const value = this.numericValue();
        this.setFormattedDraft(value);
    }
    /**
     * Accepts a programmatic value without synthesizing user events.
     */
    writeValue(value: unknown): void {
        this.hasWrittenValue = true;
        const valid = value === null || (typeof value === 'number' && Number.isFinite(value));
        this.value.set(valid && typeof value === 'number' ? value : null);
        this.reset();
        this.writtenInvalid.set(!valid);
    }
    /**
     * Registers the change callback for reactive and template-driven forms.
     */
    registerOnChange(fn: (value: number | null) => void): void {
        this.onChange = fn;
    }
    /**
     * Registers the touched callback for the field as a whole.
     */
    registerOnTouched(fn: () => void): void {
        this.onTouched = fn;
    }
    /**
     * Combines the CVA disabled state with the local input and inherited fieldset state.
     */
    setDisabledState(disabled: boolean): void {
        this.cvaDisabled.set(disabled);
    }
    /**
     * Reports native and intrinsic errors to Angular Forms and the Signal Forms CVA bridge.
     */
    validate(_control: AbstractControl): ValidationErrors | null {
        return this.validationErrors();
    }
    /**
     * Lets the form revalidate when constraints or the draft change.
     */
    registerOnValidatorChange(fn: () => void): void {
        this.onValidatorChange = fn;
    }
    /**
     * Applies shared `uiFormControl` metadata for IDs, ARIA, required state, and disabled state.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formState.set(state);
    }

    /**
     * Switches to editable text only if the original input still has focus and the draft is
     * unchanged. Read the range after native `select()`. Extend a full selection to the new length
     * and clamp partial ranges and the caret to the available text.
     */
    private finishFocusEdit(request: NumberFieldFocusRequest): void {
        if (this.pendingFocus !== request) return;
        this.pendingFocus = null;
        try {
            const input = request.input;
            if (
                this.destroyRef.destroyed ||
                !this.focused() ||
                this.interactionBlocked() ||
                this.composing() ||
                this.activeInput() !== input ||
                !input.isConnected ||
                !input.matches(':focus') ||
                this.draft() !== request.draft
            )
                return;
            const start = input.selectionStart;
            const end = input.selectionEnd;
            const selectedAll = start === 0 && end === input.value.length;
            const direction = input.selectionDirection ?? 'none';
            const text = this.formatModelValue(this.numericValue(), true);
            this.draft.set({ text, raw: true });
            if (input.value === text) return;
            input.value = text;
            if (selectedAll) input.setSelectionRange(0, text.length, direction);
            else if (start !== null && end !== null)
                input.setSelectionRange(
                    Math.min(start, text.length),
                    Math.min(end, text.length),
                    direction,
                );
        } finally {
            request.complete();
        }
    }

    /**
     * Invalidates pending work and releases Angular `PendingTasks` immediately. The queued
     * microtask checks the session object and leaves the DOM untouched.
     */
    private cancelFocusEdit(): void {
        const pending = this.pendingFocus;
        this.pendingFocus = null;
        pending?.complete();
    }

    /**
     * Creates the display from the committed model and records where the text came from.
     */
    private setFormattedDraft(value: number | null): void {
        const raw = this.focused() && !this.readonly();
        this.draft.set({ text: this.formatModelValue(value, raw), raw });
    }

    /**
     * Round for display only. Editable text preserves full `number` precision.
     */
    private formatModelValue(value: number | null, editable: boolean): string {
        const format = this.formatState().formatter;
        if (value === null) return '';
        return editable ? format.formatEditable(value) : format.format(value);
    }

    /**
     * Check the fieldset synchronously before acting. Computed state may remain cached until
     * `MutationObserver` runs, so read the native disabled state directly.
     */
    private interactionBlocked(): boolean {
        return this.isDisabled() || this.nativeDisabled.isDisabled() || this.readonly();
    }

    /**
     * Calculates a button or keyboard target. A draft can be outside the range until blur. Moving
     * down to the maximum cannot count as an increment.
     *
     * @param direction Direction relative to the edited number.
     * @param count Steps to move along the grid.
     * @returns The next number, or `null` if movement in that direction is unavailable.
     */
    private nextStep(direction: 1 | -1, count = 1): number | null {
        if (this.formatState().invalid) return null;
        const origin = this.stepOrigin();
        const target = stepNumberFieldValue(
            origin,
            direction,
            this.effectiveStep(),
            this.min(),
            this.stepMaximum(),
            count,
            this.step() !== 'any',
        );
        if (target === null || origin === null) return target;
        const advances = direction > 0 ? target > origin : target < origin;
        return advances ? target : null;
    }
    /**
     * Commits a user change to the model, CVA, and detailed change event in one place.
     */
    private commit(
        value: number | null,
        source: UiNumberFieldChangeSource,
        event: Event | null,
    ): void {
        const previousValue = this.numericValue();
        const repairsInvalidWrite =
            this.writtenInvalid() || (this.value() !== null && !Number.isFinite(this.value()));
        this.writtenInvalid.set(false);
        if (Object.is(previousValue, value) && !repairsInvalidWrite) return;
        this.value.set(value);
        this.onChange(value);
        this.valueChangeDetails.emit({ value, previousValue, source, event });
    }
}
