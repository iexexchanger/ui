import { preventUiDefault } from '../../utils/activation';
import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { UiNativeCheckedState } from '../../utils/native-checked-state';
import { UiIdGenerator } from '../../utils/id-generator';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Renderer2,
    booleanAttribute,
    computed,
    forwardRef,
    inject,
    input,
    linkedSignal,
    model,
    output,
    signal,
    viewChild,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import type { FormCheckboxControl } from '@angular/forms/signals';

import { cn } from '../../utils';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { mergeIds } from '../form/form.utils';
import { UiFormFieldComponent } from '../form/form-field.component';
import { UiCheckboxChangeEvent } from './checkbox.types';
import type { UiCheckboxAriaInvalid, UiCheckboxState } from './checkbox.types';

/**
 * Wraps a native checkbox so the browser handles Space, labels, required validation, and form
 * submission. Synchronizes the boolean model, indeterminate state, and Angular Forms. The input
 * owns the accessible name and the checkmark is decorative. Signal Forms supplies the submission
 * name unless explicitly overridden.
 */
@Component({
    imports: [UiDraftValueDirective],
    selector: 'ui-checkbox',
    templateUrl: './checkbox.component.html',
    styleUrl: './checkbox.component.scss',
    host: {
        'data-slot': 'checkbox',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-labelledby]': 'null',
        '[attr.aria-invalid]': 'resolvedAriaInvalid()',
        '[attr.data-state]': 'state()',
        '[attr.data-checked]': 'state() !== "unchecked" ? "" : null',
        '[attr.data-unchecked]': 'state() === "unchecked" ? "" : null',
        '[attr.data-indeterminate]': 'resolvedIndeterminate() ? "" : null',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.data-readonly]': 'readonly() ? "" : null',
        '[attr.data-required]': 'isRequired() ? "" : null',
        '[class]': 'hostClass()',
    },
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiCheckboxComponent),
            multi: true,
        },
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiCheckboxComponent) },
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCheckboxComponent
    implements OnChanges, OnInit, ControlValueAccessor, FormCheckboxControl, UiFormControlBridge
{
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-checkbox-');
    private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('checkboxInput');
    private readonly renderer = inject(Renderer2);
    private readonly formControlState = signal<UiFormControlState | null>(null);
    private readonly formField = inject(UiFormFieldComponent, {optional: true});

    /**
     * ID of the input targeted by an external `label[for]`. Removes the host ID to prevent
     * duplicates.
     */
    readonly id = input<string | null>(null);

    /**
     * Boolean model shared by `[(checked)]`, ControlValueAccessor, and Signal Forms. The mixed
     * state never introduces a string value.
     */
    readonly checked = model(false);

    /**
     * Initial selection and native reset value for a standalone checkbox. Explicit `checked` and
     * Angular Forms take precedence. Later input changes preserve user selections.
     */
    readonly defaultChecked = input(false, { transform: booleanAttribute });

    /**
     * Indicates partial selection, such as a table header with some rows selected. The first
     * allowed activation checks the box and clears the mixed state.
     */
    readonly indeterminate = input(false, { transform: booleanAttribute });

    /**
     * Tracks a locally mutable mixed state. Activation clears it until the next `indeterminate`
     * input change. `linkedSignal` handles this without copying values between signals on each
     * change detection pass.
     */
    protected readonly resolvedIndeterminate = linkedSignal(() => this.indeterminate());

    /**
     * Field name for FormData and Signal Forms. As with a native input, an empty name excludes the
     * field from submission.
     */
    readonly name = input('');

    /**
     * Value submitted when checked. Defaults to the native `"on"`. The TypeScript property is
     * `submissionValue` because Signal Forms reserves `value` for nonboolean controls.
     */
    readonly submissionValue = input('on', { alias: 'value' });

    /**
     * Optional value submitted when unchecked. The hidden input is enabled only when
     * `checked=false` so FormData receives a single entry.
     */
    readonly uncheckedValue = input<string | null>(null);

    /**
     * ID of the owning form when the control sits outside its DOM tree. Both inputs and the reset
     * handler use this association.
     */
    readonly form = input<string | null>(null);

    /**
     * Blocks pointer and keyboard input alongside Angular Forms. Disabled fieldsets still apply.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Enables native required validation before form submission. `uiFormControl` metadata can also
     * require a selection.
     */
    readonly required = input(false, { transform: booleanAttribute });

    /**
     * Flags errors outside forms. When `uiFormControl` is present, the form adapter controls when
     * to show them.
     */
    readonly invalid = input(false, { transform: booleanAttribute });

    /**
     * Prevents toggling while keeping the control focusable and including its value in form
     * submission.
     */
    readonly readonly = input(false, { transform: booleanAttribute });

    /**
     * Updates on focus loss to support `updateOn: 'blur'`.
     */
    readonly touched = model(false);

    /**
     * Reports the end of an interaction to Angular Signal Forms 22. Emits on blur independently of
     * changes to the boolean value.
     */
    readonly touch = output<void>();

    /**
     * Coordinates ControlValueAccessor and native submission. `checked` remains the source of truth
     * and cancellation runs before commit.
     */
    protected readonly checkedState = new UiNativeCheckedState(this, this.inputRef);
    protected readonly nativeName = this.checkedState.name;

    /**
     * Requests a change before updating the model or ControlValueAccessor. Call `cancel()` to
     * preserve the existing selection.
     */
    readonly checkedChangeDetails = output<UiCheckboxChangeEvent>();

    /**
     * Accessible name for checkboxes without a visible label, such as row selectors. Use native
     * `for` and `id` associations for visible labels.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });

    /**
     * IDs of elements that name the checkbox. The focusable input owns this attribute.
     */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });

    /**
     * Combines custom hints with the `uiFormControl` description and error. The shared forms
     * utility removes duplicate IDs.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });

    /**
     * Native invalid state, including `grammar` and `spelling`. Reaches the input and works with
     * Field styling.
     */
    readonly ariaInvalid = input<UiCheckboxAriaInvalid | null>(null, { alias: 'aria-invalid' });

    /**
     * Controls the checkbox's appearance, size, and placement. `size-*` now resizes the square
     * itself.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Uses the form ID, explicit ID, or local fallback in that order. Each targets the same native
     * input.
     */
    protected readonly resolvedId = computed<string>(() => {
        return this.formControlState()?.id ?? this.id() ?? this.fallbackId;
    });

    /**
     * Combines disabled states while honoring an explicit `disabled` input.
     */
    protected readonly isDisabled = computed<boolean>(() => {
        return (
            this.disabled() || this.checkedState.disabled() || (this.formControlState()?.disabled ?? false)
        );
    });

    /**
     * Preserves explicit required validation alongside external form constraints.
     */
    protected readonly isRequired = computed<boolean>(() => {
        return this.required() || (this.formControlState()?.required ?? false);
    });

    /**
     * Combines user and form descriptions without duplicate IDs.
     */
    protected readonly describedBy = computed<string | null>(() => {
        return mergeIds(this.formControlState()?.describedBy, this.ariaDescribedBy());
    });

    /**
     * Merges the form error with explicit ARIA values, preserving special cases. The string
     * `"false"` remains valid and does not trigger error styling.
     */
    protected readonly resolvedAriaInvalid = computed<string | null>(() => {
        if (this.formControlState()?.invalid ?? this.invalid()) {
            return 'true';
        }
        const value = this.ariaInvalid();
        return value === null ? null : String(value);
    });

    /**
     * Shares visual state between the indicator and data attributes. Mixed state takes precedence
     * over the current boolean value.
     */
    protected readonly state = computed<UiCheckboxState>(() => {
        if (this.resolvedIndeterminate()) {
            return 'indeterminate';
        }
        return this.checked() ? 'checked' : 'unchecked';
    });

    /**
     * Uses Nova's 16 px square, 4 px corner radius, and 3 px focus ring. CSS follows the input's
     * actual focus-visible and disabled states. Colors transition over 150 ms while the indicator
     * updates immediately. In a FieldLabel card, the outer border shows focus instead of a second
     * ring on the checkbox. The card rule needs explicit precedence because `:has` with the native
     * input is more specific than `:focus-visible` alone.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'peer relative inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input align-top outline-none',
            'transition-colors duration-150 motion-reduce:transition-none dark:bg-input/30',
            'has-[:focus-visible]:border-ring has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
            'group-has-[:focus-visible]/field-label:ring-0! group-has-[:focus-visible]/field-label:not-data-checked:border-input! group-has-[:focus-visible]/field-label:data-checked:border-primary!',
            'has-[[data-slot=checkbox-input]:disabled]:cursor-not-allowed has-[[data-slot=checkbox-input]:disabled]:opacity-50',
            'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
            'data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground dark:data-checked:bg-primary',
            'aria-invalid:data-checked:border-primary',
            this.className(),
        );
    });

    /**
     * Distinguishes explicit `checked=false` from an omitted input so `defaultChecked` respects
     * controlled values. Tracks the presence of `name` separately, including an empty string.
     *
     * @param changes Inputs changed during the current Angular pass.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.checkedState.onChanges(changes);
    }

    /**
     * Applies the initial standalone selection and saves the reset value. The form adapter and
     * explicit `checked` override `defaultChecked`. The initialized FormField supplies the
     * submission name without a circular injection dependency.
     */
    ngOnInit(): void {
        this.checkedState.initialize();
    }

    /**
     * Accepts typed form metadata without querying for a child control. Pass `null` to restore the
     * component's own inputs.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formControlState.set(state);
    }

    /**
     * Cancel live clicks on read-only or disabled controls. The browser has already
     * toggled the box during replay, so the change handler restores its state instead.
     */
    protected onNativeClick(event: MouseEvent): void {
        if (this.readonly() || this.isDisabled()) {
            preventUiDefault(event);
        }
    }

    /**
     * Processes one cancelable native toggle and reconciles the DOM. Mixed always becomes checked,
     * even if the browser cleared `indeterminate` before the change handler ran. Clears form errors
     * only after accepting a boolean change.
     */
    protected onNativeChange(event: Event): void {
        const nativeInput = this.inputRef()?.nativeElement;
        if (!nativeInput) {
            return;
        }
        if (this.isDisabled() || this.readonly() || nativeInput.matches(':disabled')) {
            this.syncNativeState();
            return;
        }
        const mixed = this.resolvedIndeterminate();
        const next = mixed || nativeInput.checked;
        // Moving from mixed to checked counts as an action even when `checked=true`.
        if (!mixed && next === this.checked()) {
            return;
        }
        const details = new UiCheckboxChangeEvent(next, event);
        this.checkedChangeDetails.emit(details);
        if (details.isCanceled) {
            this.syncNativeState();
            return;
        }
        const changed = this.checked() !== next;
        this.resolvedIndeterminate.set(false);
        this.checkedState.commit(next);
        this.syncNativeState();
        if (changed) {
            this.formField?.dismissErrorAfterUserChange();
        }
    }

    /**
     * Reports focus loss separately from value changes so blur-based updates commit at the right
     * time.
     */
    protected markTouched(): void {
        this.checkedState.markTouched();
    }

    /**
     * Restores the DOM from the model after cancellation or native reset. Renderer2 works with SSR
     * and dispatches no synthetic input or change events.
     */
    private syncNativeState(): void {
        const nativeInput = this.inputRef()?.nativeElement;
        if (nativeInput) {
            this.renderer.setProperty(nativeInput, 'checked', this.checked());
            this.renderer.setProperty(nativeInput, 'indeterminate', this.resolvedIndeterminate());
        }
    }

    /**
     * Resets interaction state while preserving the external form value. Signal Forms calls this
     * after resetting its model.
     */
    reset(): void {
        this.touched.set(false);
        this.resolvedIndeterminate.set(this.indeterminate());
        this.syncNativeState();
    }

    /**
     * Focuses the native input for the public API and Signal Forms. Pass `preventScroll` to
     * preserve the current scroll position.
     */
    focus(options?: FocusOptions): void {
        this.inputRef()?.nativeElement.focus(options);
    }

    /**
     * Accepts an external boolean from Angular Forms. A reset to `null` means false. Writes never
     * invoke the change callback.
     */
    writeValue(value: unknown): void {
        this.checkedState.writeValue(value);
    }

    /**
     * Stores the Angular Forms callback for accepted user toggles.
     */
    registerOnChange(callback: (value: boolean) => void): void {
        this.checkedState.registerOnChange(callback);
    }

    /**
     * Stores the callback invoked on focus loss. Toggling alone does not end the interaction.
     */
    registerOnTouched(callback: () => void): void {
        this.checkedState.registerOnTouched(callback);
    }

    /**
     * Applies the Forms disabled state independently of the `disabled` input. Reenabling the form
     * keeps explicitly disabled controls disabled.
     */
    setDisabledState(disabled: boolean): void {
        this.checkedState.disabled.set(disabled);
    }
}
