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
import { UiSwitchChangeEvent } from './switch.types';
import type { UiSwitchAriaInvalid, UiSwitchSize } from './switch.types';

/**
 * Normalizes the legacy nullable name for Signal Forms' string contract. Exclude `null` and
 * nonstring values from `FormData` to avoid accidental keys like `"null"` and `"[object Object]"`.
 */
function normalizeSwitchName(value: unknown): string {
    return typeof value === 'string' ? value : '';
}

/**
 * Native input with an accessible `switch` role. The browser handles labels, Space, required
 * validation, and submission. Angular Forms shares the boolean model. Animate only thumb movement
 * and colors, keeping dimensions fixed on press. Without an explicit `name`, submission uses the
 * Signal Forms field name.
 */
@Component({
    selector: 'ui-switch',
    template: `
        <input
            #switchInput
            type="checkbox"
            role="switch"
            data-slot="switch-input"
            data-ui-form-managed-change
            class="absolute -inset-x-3 -inset-y-2 z-10 m-0 h-[calc(100%+1rem)] w-[calc(100%+1.5rem)] cursor-pointer opacity-0 disabled:cursor-not-allowed"
            [id]="resolvedId()"
            [attr.name]="nativeName() || null"
            [attr.form]="form()"
            [value]="submissionValue()"
            [defaultChecked]="checkedState.initialChecked()"
            [checked]="checked()"
            [disabled]="isDisabled()"
            [required]="isRequired()"
            [attr.aria-checked]="checked()"
            [attr.aria-label]="ariaLabelAttribute() ?? ariaLabel()"
            [attr.aria-labelledby]="ariaLabelledBy()"
            [attr.aria-describedby]="describedBy()"
            [attr.aria-invalid]="resolvedAriaInvalid()"
            [attr.aria-readonly]="readonly() ? 'true' : null"
            (click)="onNativeClick($event)"
            (change)="onNativeChange($event)"
            (blur)="markTouched()"
        />
        @if (uncheckedValue() !== null) {
            <input
                type="hidden"
                [attr.name]="nativeName() || null"
                [attr.form]="form()"
                [value]="uncheckedValue() ?? ''"
                [disabled]="isDisabled() || checked()"
            />
        }
        <span
            data-slot="switch-thumb"
            aria-hidden="true"
            [class]="thumbClass()"
            [attr.data-checked]="checked() ? '' : null"
            [attr.data-unchecked]="checked() ? null : ''"
            [attr.data-disabled]="isDisabled() ? 'true' : null"
            [attr.data-readonly]="readonly() ? '' : null"
            [attr.data-required]="isRequired() ? '' : null"
        >
            <ng-content select="[uiSwitchThumb]" />
        </span>
    `,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiSwitchComponent),
            multi: true,
        },
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiSwitchComponent) },
    ],
    host: {
        'data-slot': 'switch',
        '[class]': 'hostClass()',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-labelledby]': 'null',
        '[attr.aria-invalid]': 'resolvedAriaInvalid()',
        '[attr.data-size]': 'size()',
        '[attr.data-state]': 'checked() ? "checked" : "unchecked"',
        '[attr.data-checked]': 'checked() ? "" : null',
        '[attr.data-unchecked]': 'checked() ? null : ""',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.data-readonly]': 'readonly() ? "" : null',
        '[attr.data-required]': 'isRequired() ? "" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSwitchComponent
    implements OnChanges, OnInit, ControlValueAccessor, FormCheckboxControl, UiFormControlBridge
{
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-switch-');
    private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('switchInput');
    private readonly renderer = inject(Renderer2);
    private readonly formControlState = signal<UiFormControlState | null>(null);
    private readonly formField = inject(UiFormFieldComponent, {optional: true});

    /**
     * Track and thumb size. The default track is 32 px wide and `sm` is 24 px. The hit area extends
     * beyond the visible track.
     */
    readonly size = input<UiSwitchSize>('default');

    /**
     * Native input ID for an external `label[for]`. The wrapper adds no duplicate ID or extra tab
     * stop.
     */
    readonly id = input<string | null>(null);

    /**
     * Boolean model for `[(checked)]`, classic forms, and Signal Forms. The separate `value` input
     * controls the submitted string.
     */
    readonly checked = model(false);

    /**
     * Initial standalone state and native reset target. Applied once. An explicit `checked=false`
     * or a form value takes precedence.
     */
    readonly defaultChecked = input(false, { transform: booleanAttribute });

    /**
     * Entry name in `FormData`. An empty string or `null` omits the switch from submission.
     * Nullable names remain supported for compatibility.
     */
    readonly name = input('', { transform: normalizeSwitchName });

    /**
     * Native submission value when checked. Defaults to `"on"`. The property name `submissionValue`
     * avoids a conflict with Signal Forms.
     */
    readonly submissionValue = input('on', { alias: 'value' });

    /**
     * Optional `FormData` string for the unchecked state. Disable the hidden input when
     * `checked=true` to avoid duplicate entries.
     */
    readonly uncheckedValue = input<string | null>(null);

    /**
     * Owner form ID for a switch outside the form. Changes update both native submission and the
     * reset listener.
     */
    readonly form = input<string | null>(null);

    /**
     * Blocks interaction and focus in combination with Angular Forms. An enclosing
     * `fieldset[disabled]` also disables the native input.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Prevents changes while preserving focus and value submission. Blocks activation through the
     * associated label and the Space key.
     */
    readonly readonly = input(false, { transform: booleanAttribute });

    /**
     * Requires the switch to be on for native form submission. The `uiFormControl` adapter can also
     * supply this constraint.
     */
    readonly required = input(false, { transform: booleanAttribute });

    /**
     * Enables error styling outside a form adapter. Within `uiFormControl`, form state determines
     * when errors appear.
     */
    readonly invalid = input(false, { transform: booleanAttribute });

    /**
     * Updates touched state on blur. Changes to `checked` preserve deferred `updateOn: 'blur'`
     * updates.
     */
    readonly touched = model(false);

    /**
     * Notifies Signal Forms when interaction ends, even when the user leaves the value unchanged.
     */
    readonly touch = output<void>();

    /**
     * Shares lifecycle handling for CVA and native submission. `checked` remains the source of
     * truth and cancellation runs before commit.
     */
    protected readonly checkedState = new UiNativeCheckedState(this, this.inputRef);
    protected readonly nativeName = this.checkedState.name;

    /**
     * Emits a cancelable request before updating the model and notifying the form. Programmatic
     * `checked` updates bypass this user event.
     */
    readonly checkedChangeDetails = output<UiSwitchChangeEvent>();

    /**
     * Legacy `ariaLabel` spelling retained for existing callers.
     */
    readonly ariaLabel = input<string | null>(null);

    /**
     * Standard `aria-label` takes precedence over `ariaLabel`. The accessible name belongs to the
     * focusable input.
     */
    readonly ariaLabelAttribute = input<string | null>(null, { alias: 'aria-label' });

    /**
     * Links the switch to its visible label, including labels inside cards.
     */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });

    /**
     * Adds the switch's own description to form descriptions and errors without duplicate IDs.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });

    /**
     * Forwards the exact ARIA error state. An explicit `false` leaves error styling off.
     */
    readonly ariaInvalid = input<UiSwitchAriaInvalid | null>(null, { alias: 'aria-invalid' });

    /**
     * Additional track classes that override the default styling.
     */
    readonly className = input<string>('', { alias: 'class' });

    protected readonly resolvedId = computed<string>(() => {
        return this.formControlState()?.id ?? this.id() ?? this.fallbackId;
    });
    protected readonly isDisabled = computed<boolean>(() => {
        return (
            this.disabled() || this.checkedState.disabled() || (this.formControlState()?.disabled ?? false)
        );
    });
    protected readonly isRequired = computed<boolean>(() => {
        return this.required() || (this.formControlState()?.required ?? false);
    });
    protected readonly describedBy = computed<string | null>(() => {
        return mergeIds(this.formControlState()?.describedBy, this.ariaDescribedBy());
    });
    protected readonly resolvedAriaInvalid = computed<string | null>(() => {
        if (this.formControlState()?.invalid ?? this.invalid()) {
            return 'true';
        }
        const value = this.ariaInvalid();
        return value === null ? null : String(value);
    });

    /**
     * Styles the track without doubling disabled opacity or adding shadows. Colors and focus follow
     * the native input, including fieldset state. Motion keeps dimensions stable and respects
     * reduced motion settings.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'peer group/switch relative inline-flex shrink-0 items-center rounded-full border border-transparent align-middle outline-none',
            this.size() === 'sm' ? 'h-[14px] w-6' : 'h-[18.4px] w-8',
            'transition-colors motion-reduce:transition-none',
            'has-[:focus-visible]:border-ring has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
            'has-[[data-slot=switch-input]:disabled]:cursor-not-allowed has-[[data-slot=switch-input]:disabled]:opacity-50',
            'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
            'data-checked:bg-primary data-unchecked:bg-input dark:data-unchecked:bg-input/80',
            this.className(),
        );
    });

    /**
     * Moves the thumb between equal track insets. RTL reverses the offset. Rapid toggles continue
     * the current CSS transition without timers or position resets.
     */
    protected readonly thumbClass = computed<string>(() => {
        return cn(
            'pointer-events-none inline-flex shrink-0 items-center justify-center rounded-full bg-background text-foreground ring-0',
            'transition-transform motion-reduce:transition-none',
            'data-checked:translate-x-[calc(100%-2px)] rtl:data-checked:translate-x-[calc(-100%+2px)] data-unchecked:translate-x-0',
            'dark:data-checked:bg-primary-foreground dark:data-unchecked:bg-foreground',
            '[&_ui-icon]:inline-flex [&_ui-icon]:items-center [&_ui-icon]:justify-center [&_svg]:block',
            this.size() === 'sm' ? 'size-3 [&_svg]:size-2!' : 'size-4 [&_svg]:size-2.5!',
        );
    });

    /**
     * Distinguishes an explicit `false` from an omitted `checked` binding so `defaultChecked`
     * cannot overwrite controlled state. An explicit `name`, including an empty string, remains
     * under caller control.
     *
     * @param changes Inputs changed during this Angular pass.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.checkedState.onChanges(changes);
    }

    /**
     * Applies standalone state before the first render, including SSR. Save it for native reset
     * without rereading the default input. Resolve the submission name after `FormField`
     * initializes.
     */
    ngOnInit(): void {
        this.checkedState.initialize();
    }

    /**
     * Accepts `uiFormControl` metadata through a typed adapter. Passing `null` restores control to
     * the switch's own inputs.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formControlState.set(state);
    }

    /**
     * Cancels read-only activation before native `change`. Calling `preventDefault` lets the
     * browser restore `checked` after the click.
     */
    protected onNativeClick(event: MouseEvent): void {
        if (this.readonly() || this.isDisabled()) {
            event.preventDefault();
        }
    }

    /**
     * Allows cancellation before committing a permitted toggle. Late or synthetic changes cannot
     * bypass `disabled` or `readonly`. Clear a server error only after accepting the new value.
     */
    protected onNativeChange(event: Event): void {
        const input = this.inputRef()?.nativeElement;
        if (!input) {
            return;
        }
        if (this.isDisabled() || this.readonly() || input.matches(':disabled')) {
            this.syncNativeState();
            return;
        }
        const next = input.checked;
        if (next === this.checked()) {
            return;
        }
        const details = new UiSwitchChangeEvent(next, event);
        this.checkedChangeDetails.emit(details);
        if (details.isCanceled) {
            this.syncNativeState();
            return;
        }
        this.checkedState.commit(next);
        this.syncNativeState();
        this.formField?.dismissErrorAfterUserChange();
    }

    /**
     * Reports blur separately from `checked` changes. A blur after reset marks the control touched
     * again.
     */
    protected markTouched(): void {
        this.checkedState.markTouched();
    }

    /**
     * Restores the DOM from the current model after cancellation or reset. `Renderer2` supports SSR
     * and emits no extra input or change events.
     */
    private syncNativeState(): void {
        const input = this.inputRef()?.nativeElement;
        if (input) {
            this.renderer.setProperty(input, 'checked', this.checked());
        }
    }

    /**
     * Clears touched state while retaining the form's value. Signal Forms calls this after
     * resetting its own model.
     */
    reset(): void {
        this.touched.set(false);
        this.syncNativeState();
    }

    /**
     * Focuses the native input with the caller's options. Use `preventScroll` to keep the page
     * stationary.
     */
    focus(options?: FocusOptions): void {
        this.inputRef()?.nativeElement.focus(options);
    }

    /**
     * Accepts a boolean form value without calling the change handler. Treat `null` and invalid
     * external types as off.
     */
    writeValue(value: unknown): void {
        this.checkedState.writeValue(value);
    }

    /**
     * Registers a callback for accepted user changes only. An active adapter suppresses the
     * standalone `defaultChecked`.
     */
    registerOnChange(callback: (checked: boolean) => void): void {
        this.checkedState.registerOnChange(callback);
    }

    /**
     * Stores the end-of-interaction callback for blur.
     */
    registerOnTouched(callback: () => void): void {
        this.checkedState.registerOnTouched(callback);
    }

    /**
     * Combines CVA disablement with the local `disabled` input. Enabling the form preserves an
     * explicit component restriction.
     */
    setDisabledState(disabled: boolean): void {
        this.checkedState.disabled.set(disabled);
    }
}
