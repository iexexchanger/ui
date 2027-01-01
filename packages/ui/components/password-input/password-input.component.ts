import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { injectUiText } from '../../utils/locale';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { UiNativeFormName } from '../../utils/native-form-name';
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
    output,
    signal,
    viewChild,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';
import { UiIconComponent } from '../../utils/icon.component';
import { Eye, EyeOff, X } from '@lucide/icons';

import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input/input.directive';
import { cn, isDomNode, UiIdGenerator } from '@ui/utils';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { mergeIds } from '../form/form.utils';
import { inputSizeVariants } from '../input/input.variants';
import type { UiInputSize } from '../input/input.types';

type PasswordStrength = 'empty' | 'weak' | 'medium' | 'good' | 'strong';

interface PasswordRuleItem {
    readonly key: string;
    readonly label: string;
    readonly passed: boolean;
}

/**
 * Password field built on `uiInput`. Supports a visibility toggle, clear button, strength meter,
 * and projected overlay label. The native input inherits its Signal Forms name unless the caller
 * provides `name`. The toggle, feedback panel, and clear button are off by default.
 */
@Component({
    selector: 'ui-password-input',
    imports: [UiDraftValueDirective, UiInputDirective, UiButtonComponent, UiIconComponent],
    templateUrl: './password-input.component.html',
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiPasswordInputComponent),
            multi: true,
        },
        {
            provide: UI_FORM_CONTROL_BRIDGE,
            useExisting: forwardRef(() => UiPasswordInputComponent),
        },
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '[class]': 'hostClasses()',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-labelledby]': 'null',
        '[attr.data-size]': 'size()',
        '[style.--ui-input-content-padding-end]': 'contentEndPadding()',
        'data-slot': 'password-input',
        '(focusout)': 'onFocusOut($event)',
    },
})
export class UiPasswordInputComponent
    implements OnChanges, OnInit, ControlValueAccessor, FormValueControl<string>, UiFormControlBridge
{
    private readonly translateUi = injectUiText();
    protected readonly uiTitleText = computed(() => this.translateUi('ui.password.meter.title', $localize`:@@ui.password.meter.title:Надёжность пароля`, 'Password strength'));
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly cvaDisabled = signal(false);
    private readonly formState = signal<UiFormControlState | null>(null);
    private initialValue = '';
    private hasWrittenValue = false;
    private onChange: (value: string) => void = () => {};
    private onTouched: () => void = () => {};
    private readonly inputElement = viewChild<ElementRef<HTMLInputElement>>('passwordInput');

    /**
     * Forwards the accessible name to the native input. Naming the wrapper alone leaves the field
     * unnamed for assistive technology.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });

    /**
     * Associates the field with a visible label by ID. The existing `id` input also supports an
     * external `label[for]`.
     */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });

    /**
     * Links instructions and errors to the focusable input, preserving multiple IDs as a
     * space-separated list.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });

    /**
     * Allows selection and copying while preventing edits and clearing. Revealing the password
     * remains available because it leaves the value unchanged.
     */
    readonly readonly = input(false, { transform: booleanAttribute });

    /**
     * Overlay label projected into the component, if present.
     */

    /**
     * Current field value.
     */
    readonly value = model<string>('');
    /** Synchronizes touched state when the interaction actually ends. */
    readonly touched = model(false);
    readonly touch = output<void>();
    readonly required = input(false, { transform: booleanAttribute });

    /**
     * Shared Input size for the field, clear button, and visibility toggle. The default field is 40
     * px tall with even spacing around actions.
     */
    readonly size = input<UiInputSize>('default');

    /**
     * Exposes shared sizing tokens on the wrapper to keep the field and actions in sync.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn('group block w-full min-w-0', inputSizeVariants(this.size()));
    });

    /**
     * Explicit ID for the native input.
     */
    readonly id = input<string | null>(null);

    /**
     * Placeholder text for the password field.
     */
    readonly placeholder = input<string>('');

    /**
     * Name of the password input.
     */
    readonly name = input('', {
        transform: (value: unknown) => (typeof value === 'string' ? value : ''),
    });
    private readonly nativeFormName = new UiNativeFormName(this.name);

    /**
     * Passes the Signal Forms name to the native input unless the caller supplied one explicitly.
     */
    protected readonly nativeName = this.nativeFormName.value;

    /**
     * Native autocomplete hint.
     */
    readonly autocomplete = input<string>('current-password');

    /**
     * Whether the field is disabled.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Whether the field is invalid.
     */
    readonly invalid = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Shows the strength meter panel. Off by default.
     */
    readonly feedback = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Shows the password visibility toggle. Off by default.
     */
    readonly toggleMask = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Shows the clear button. Off by default.
     */
    readonly clearable = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Additional classes for the input itself.
     */
    readonly inputClass = input<string | null>(null);

    /**
     * Whether the field has focus.
     */
    protected readonly isFocused = signal<boolean>(false);

    /**
     * Whether the password is visible.
     */
    protected readonly revealPassword = signal<boolean>(false);

    /**
     * Generated fallback ID.
     */
    private readonly generatedId = inject(UiIdGenerator).getId('ui-password-input-');

    /**
     * Resolved ID for the native input.
     */
    protected readonly resolvedId = computed<string>(() => {
        return this.id() ?? this.formState()?.id ?? this.generatedId;
    });
    protected readonly isDisabled = computed(
        () => this.disabled() || this.cvaDisabled() || this.formState()?.disabled === true,
    );
    /**
     * Lets the form adapter decide when to show errors. A raw Signal Forms `invalid` state must not
     * highlight an untouched field. Without the adapter, honor the component's explicit error
     * state.
     */
    protected readonly isInvalid = computed<boolean>(
        () => this.formState()?.invalid ?? this.invalid(),
    );
    protected readonly isRequired = computed(
        () => this.required() || this.formState()?.required === true,
    );
    /**
     * Combines local hints with the form description and current error. Deduplicate IDs while
     * preserving the accessible description order.
     */
    protected readonly describedBy = computed(
        () => mergeIds(this.ariaDescribedBy(), this.formState()?.describedBy),
    );

    /**
     * Native input type for the current visibility state.
     */
    protected readonly inputType = computed<'password' | 'text'>(() => {
        return this.toggleMask() && this.revealPassword() ? 'text' : 'password';
    });

    /**
     * Whether the clear button should be visible.
     */
    protected readonly shouldShowClear = computed<boolean>(() => {
        return (
            this.clearable() && !this.isDisabled() && !this.readonly() && this.value().length > 0
        );
    });

    /**
     * Whether at least one trailing action is visible.
     */
    private readonly hasAnyRightAction = computed<boolean>(() => {
        return this.shouldShowClear() || this.toggleMask();
    });

    /**
     * Whether both trailing actions are visible.
     */
    private readonly hasTwoRightActions = computed<boolean>(() => {
        return this.shouldShowClear() && this.toggleMask();
    });

    /**
     * Reserves space for actions at the inline end. The native input and overlay label share the
     * same offset so long labels stay clear of the visibility toggle. Size and button count changes
     * require no DOM measurements.
     */
    protected readonly contentEndPadding = computed<string>(() => {
        if (this.hasTwoRightActions()) {
            return 'calc(2 * var(--ui-input-action-size) + 2 * var(--ui-input-action-gap))';
        }

        if (this.hasAnyRightAction()) {
            return 'calc(var(--ui-input-action-size) + 2 * var(--ui-input-action-gap))';
        }

        return 'var(--ui-input-padding-x)';
    });

    /**
     * Applies shared text spacing while preserving external styles. Merge custom classes last with
     * `cn`.
     */
    protected readonly resolvedInputClass = computed<string>(() => {
        return cn('pe-[var(--ui-input-content-padding-end)]', this.inputClass());
    });

    /**
     * Whether the feedback overlay should be visible.
     */
    protected readonly shouldShowOverlay = computed<boolean>(() => {
        return this.feedback() && this.isFocused() && !this.isDisabled();
    });

    /**
     * Normalized password text.
     */
    private readonly normalizedValue = computed<string>(() => {
        return this.value();
    });

    /**
     * Rules used to assess the password.
     */
    protected readonly rules = computed<PasswordRuleItem[]>(() => {
        const password = this.normalizedValue();

        return [
            {
                key: 'length',
                label: this.translateUi('ui.password.rule.length', $localize`:@@ui.password.rule.length:Минимум 8 символов`, 'At least 8 characters'),
                passed: password.length >= 8,
            },
            {
                key: 'lowercase',
                label: this.translateUi('ui.password.rule.lowercase', $localize`:@@ui.password.rule.lowercase:Хотя бы одна строчная буква`, 'At least one lowercase letter'),
                passed: /[a-zа-яё]/.test(password),
            },
            {
                key: 'uppercase',
                label: this.translateUi('ui.password.rule.uppercase', $localize`:@@ui.password.rule.uppercase:Хотя бы одна заглавная буква`, 'At least one uppercase letter'),
                passed: /[A-ZА-ЯЁ]/.test(password),
            },
            {
                key: 'digit',
                label: this.translateUi('ui.password.rule.digit', $localize`:@@ui.password.rule.digit:Хотя бы одна цифра`, 'At least one digit'),
                passed: /\d/.test(password),
            },
            {
                key: 'special',
                label: this.translateUi('ui.password.rule.special', $localize`:@@ui.password.rule.special:Хотя бы один спецсимвол`, 'At least one special character'),
                passed: /[^A-Za-zА-Яа-яЁё0-9]/.test(password),
            },
        ];
    });

    /**
     * Number of satisfied rules.
     */
    private readonly passedRulesCount = computed<number>(() => {
        return this.rules().filter((rule: PasswordRuleItem) => rule.passed).length;
    });

    /**
     * Current password strength level.
     */
    protected readonly strength = computed<PasswordStrength>(() => {
        const password = this.normalizedValue();
        const score = this.passedRulesCount();

        if (password.length === 0) {
            return 'empty';
        }

        if (score <= 2) {
            return 'weak';
        }

        if (score === 3) {
            return 'medium';
        }

        if (score === 4) {
            return 'good';
        }

        return 'strong';
    });

    /**
     * Text label for the strength level.
     */
    protected readonly strengthLabel = computed<string>(() => {
        switch (this.strength()) {
            case 'weak':
                return this.translateUi('ui.password.strength.weak', $localize`:@@ui.password.strength.weak:Слабый`, 'Weak');
            case 'medium':
                return this.translateUi('ui.password.strength.medium', $localize`:@@ui.password.strength.medium:Средний`, 'Medium');
            case 'good':
                return this.translateUi('ui.password.strength.good', $localize`:@@ui.password.strength.good:Хороший`, 'Good');
            case 'strong':
                return this.translateUi('ui.password.strength.strong', $localize`:@@ui.password.strength.strong:Надёжный`, 'Strong');
            default:
                return this.translateUi('ui.password.strength.prompt', $localize`:@@ui.password.strength.prompt:Введите пароль`, 'Enter a password');
        }
    });

    /**
     * Number of filled meter segments.
     */
    protected readonly meterFillCount = computed<number>(() => {
        switch (this.strength()) {
            case 'weak':
                return 1;
            case 'medium':
                return 2;
            case 'good':
                return 3;
            case 'strong':
                return 4;
            default:
                return 0;
        }
    });

    /**
     * Styles for the strength meter segments.
     */
    protected readonly meterBarClasses = computed<string[]>(() => {
        const fillCount = this.meterFillCount();

        return Array.from({ length: 4 }, (_: unknown, index: number): string => {
            return cn(
                'h-1.5 flex-1 rounded-full transition-colors',
                index < fillCount ? 'bg-primary' : 'bg-muted',
            );
        });
    });

    /**
     * Accessible label for the visibility toggle.
     */
    protected readonly toggleMaskLabel = computed<string>(() => {
        return this.revealPassword()
            ? this.translateUi('ui.password.toggle.hide', $localize`:@@ui.password.toggle.hide:Скрыть пароль`, 'Hide password')
            : this.translateUi('ui.password.toggle.show', $localize`:@@ui.password.toggle.show:Показать пароль`, 'Show password');
    });

    /**
     * Accessible label for the clear button.
     */
    protected readonly clearLabel = computed<string>(() => {
        return this.translateUi('ui.password.clear', $localize`:@@ui.password.clear:Очистить пароль`, 'Clear password');
    });

    /**
     * Accepts input from the compiler-checked native field binding. Late events after disablement
     * leave the model unchanged.
     *
     * @param element Native input that emitted the event.
     */
    protected handleInput(element: HTMLInputElement, event: Event): void {
        if (this.isDisabled() || this.readonly()) {
            element.value = this.value();
            return;
        }
        // Keep provisional IME text out of the form. Commit once on `compositionend` and ignore the
        // following identical input to avoid a second CVA or value change.
        if (event instanceof InputEvent && event.isComposing) {
            return;
        }
        if (element.value === this.value()) {
            return;
        }
        this.value.set(element.value);
        this.onChange(element.value);
    }

    /**
     * Tracks the input gaining focus.
     */
    protected handleFocus(): void {
        this.isFocused.set(true);
    }

    /**
     * Handles focus leaving the password input.
     */
    protected handleBlur(): void {
        this.isFocused.set(false);
    }

    /**
     * Keeps focus in the input during a press on an action button.
     *
     * @param event Mouse press on the action.
     */
    protected preventBlur(event: MouseEvent): void {
        event.preventDefault();
    }

    /**
     * Toggles password visibility.
     */
    protected togglePasswordVisibility(): void {
        if (this.isDisabled()) {
            return;
        }

        this.revealPassword.update((value: boolean) => !value);
    }

    /**
     * Clears the value and restores focus before the button disappears. This preserves keyboard
     * position after Enter or Space. `preventScroll` keeps the page or open panel stationary.
     *
     * @param event Clear button activation.
     */
    protected clearValue(event: MouseEvent): void {
        event.preventDefault();
        event.stopPropagation();
        if (this.isDisabled() || this.readonly()) {
            return;
        }

        this.value.set('');
        this.onChange('');
        this.focus({ preventScroll: true });
    }

    /**
     * Directs focus to the native input. Used after clearing and by form adapters. Safe to call
     * before view creation because it skips missing DOM elements.
     *
     * @param options Native browser focus options.
     */
    focus(options?: FocusOptions): void {
        this.inputElement()?.nativeElement.focus(options);
    }

    /**
     * Restores the field after a reset of its current native form, even after DOM moves. The CVA
     * retains model ownership. Wait until the next task to account for late cancellation and
     * browser defaults.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            const release = this.nativeReset.bind(
                () => this.inputElement()?.nativeElement.form,
                () => {
                    if (!this.hasWrittenValue) {
                        this.value.set(this.initialValue);
                        this.touched.set(false);
                        this.revealPassword.set(false);
                    }
                    // The CVA keeps the current model while the browser resets the native input.
                    const input = this.inputElement()?.nativeElement;
                    if (input) {
                        input.value = this.value();
                    }
                },
            );
            cleanup(release);
        });
    }

    /**
     * Tracks whether `name` was set explicitly, including an empty string to omit the field from
     * submission.
     *
     * @param changes Inputs changed during this Angular pass.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.nativeFormName.onChanges(changes);
    }

    /**
     * Reads the initialized `FormField` name and captures the initial standalone value.
     */
    ngOnInit(): void {
        this.nativeFormName.initialize();
        this.initialValue = this.value();
    }

    /** Accepts form writes as strings without emitting a change back to the form. */
    writeValue(value: unknown): void {
        this.hasWrittenValue = true;
        this.value.set(typeof value === 'string' ? value : '');
    }

    registerOnChange(callback: (value: string) => void): void {
        this.onChange = callback;
    }

    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    setDisabledState(disabled: boolean): void {
        this.cvaDisabled.set(disabled);
    }

    setUiFormControlState(state: UiFormControlState | null): void {
        this.formState.set(state);
    }

    /**
     * The visibility toggle and clear button belong to one control. Moving between them continues
     * the interaction. Call `onTouched` on every actual exit to support `updateOn: 'blur'` and
     * subsequent visits after `FormControl.reset()`.
     */
    protected onFocusOut(event: FocusEvent): void {
        if (isDomNode(event.relatedTarget) && this.element.contains(event.relatedTarget)) {
            return;
        }
        this.touched.set(true);
        this.onTouched();
        this.touch.emit();
    }

    protected readonly showIcon = Eye;
    protected readonly hideIcon = EyeOff;
    protected readonly closeIcon = X;
}
