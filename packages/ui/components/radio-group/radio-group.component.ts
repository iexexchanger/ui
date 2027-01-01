import { isUiReplay, preventUiDefault } from '../../utils/activation';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiNativeFormName } from '../../utils/native-form-name';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Renderer2,
    afterRenderEffect,
    booleanAttribute,
    computed,
    contentChildren,
    forwardRef,
    inject,
    input,
    model,
    output,
    signal,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';

import { cn } from '../../utils';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { mergeIds } from '../form/form.utils';
import { UiFormFieldComponent } from '../form/form-field.component';
import { UI_RADIO_GROUP_ITEM } from './radio-group.tokens';
import type { UiRadioGroupItemContext } from './radio-group.tokens';
import { UiRadioGroupChangeEvent } from './radio-group.types';
import type { UiRadioGroupAriaInvalid, UiRadioGroupOrientation } from './radio-group.types';

/**
 * Groups native radios around a single string value. Supports standalone binding, classic Angular
 * Forms, and Signal Forms. A live query preserves DOM order and releases removed options even when
 * their IDs or values change. Signal Forms supplies the shared native name unless the caller sets
 * `name`.
 */
@Component({
    selector: 'ui-radio-group',
    template: '<ng-content />',
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiRadioGroupComponent),
            multi: true,
        },
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiRadioGroupComponent) },
    ],
    host: {
        'data-slot': 'radio-group',
        role: 'radiogroup',
        '[class]': 'hostClasses()',
        '[attr.id]': 'formControlState()?.id ?? id()',
        '[attr.data-orientation]': 'orientation()',
        '[attr.data-disabled]': 'isGroupDisabled() ? "true" : null',
        '[attr.data-readonly]': 'readonly() ? "" : null',
        '[attr.data-required]': 'isRequired() ? "" : null',
        '[attr.aria-disabled]': 'isGroupDisabled() ? "true" : null',
        '[attr.aria-invalid]': 'resolvedAriaInvalid()',
        '[attr.aria-required]': 'isRequired() ? "true" : null',
        '[attr.aria-readonly]': 'readonly() ? "true" : null',
        '[attr.aria-describedby]': 'describedBy()',
        '[attr.aria-labelledby]': 'labelledBy()',
        '(focusout)': 'onFocusOut($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiRadioGroupComponent
    implements
        OnInit,
        OnChanges,
        ControlValueAccessor,
        FormValueControl<string | null>,
        UiFormControlBridge
{
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly fallbackName = inject(UiIdGenerator).getId('ui-radio-group-');
    private readonly registeredItems = contentChildren(UI_RADIO_GROUP_ITEM, { descendants: true });
    private readonly cvaDisabled = signal(false);
    protected readonly formControlState = signal<UiFormControlState | null>(null);
    private readonly formField = inject(UiFormFieldComponent, {optional: true});
    private hasValueBinding = false;
    private usesValueAccessor = false;
    private onChange: ((value: string | null) => void) | null = null;
    private onTouched: (() => void) | null = null;
    private initialValue: string | null = null;

    /**
     * Value for `[(value)]`, CVA, and Signal Forms. `null` clears the selection. An empty string
     * remains a valid option value.
     */
    readonly value = model<string | null>(null);

    /**
     * Applies the initial selection once if no external value is set. Clearing the model later
     * never reapplies `defaultValue`.
     */
    readonly defaultValue = input<string | null>(null);

    /**
     * Native group name and `FormData` key. Generated names isolate groups when the caller omits a
     * name.
     */
    readonly name = input('');
    private readonly nativeFormName = new UiNativeFormName(this.name);

    /**
     * Shared radio name resolved from Signal Forms and the caller's explicit input.
     */
    private readonly nativeName = this.nativeFormName.value;

    /**
     * Form owner for the radios, including forms outside their ancestor tree. Rebind the native
     * reset listener when the owner changes.
     */
    readonly form = input<string | null>(null);

    /**
     * Group ID for ARIA. Individual `label[for]` elements reference option IDs. Use
     * `aria-labelledby` to name the group.
     */
    readonly id = input<string | null>(null);

    /**
     * Custom container classes that override the default layout.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Controls layout. Both arrow key pairs navigate between options. Horizontal arrows follow the
     * text direction.
     */
    readonly orientation = input<UiRadioGroupOrientation>('vertical');

    /**
     * Disables all options in addition to form-level restrictions. Individual options can also
     * disable themselves.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Preserves focus and submission of the current value while blocking changes, including native
     * label and keyboard activation.
     */
    readonly readonly = input(false, { transform: booleanAttribute });

    /**
     * Enables native `required` on the radio inputs. `uiFormControl` metadata can also make the
     * group required.
     */
    readonly required = input(false, { transform: booleanAttribute });

    /**
     * Shows errors directly outside the adapter. Inside `uiFormControl`, the external form
     * determines when to show them.
     */
    readonly invalid = input(false, { transform: booleanAttribute });

    /**
     * Forwards the standard ARIA error state to the group and focusable options. Explicit `false`
     * leaves error styling off.
     */
    readonly ariaInvalid = input<UiRadioGroupAriaInvalid | null>(null, { alias: 'aria-invalid' });

    /**
     * Appends descriptions and errors from `uiFormControl` to the hint list and removes duplicate
     * IDs.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });

    /**
     * Combines local ARIA naming with the registered form label. A `label[for]` cannot name a
     * `radiogroup`, so this association is also needed during SSR.
     */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });

    /**
     * Touched model and event for Signal Forms 22. Selecting an option leaves the group untouched
     * until focus exits.
     */
    readonly touched = model(false);
    readonly touch = output<void>();

    /**
     * Allows cancellation before the model and CVA update. Programmatic form writes never emit a
     * user selection event.
     */
    readonly valueChangeDetails = output<UiRadioGroupChangeEvent>();

    private readonly items = computed<readonly UiRadioGroupItemContext[]>(() => {
        return this.registeredItems().filter((item) => item.group === this && item.initialized());
    });

    readonly isRequired = computed<boolean>(() => {
        return this.required() || (this.formControlState()?.required ?? false);
    });

    readonly describedBy = computed<string | null>(() => {
        return mergeIds(this.formControlState()?.describedBy, this.ariaDescribedBy());
    });

    /**
     * Combines explicit labels and `uiFormLabel` references without duplicates.
     */
    protected readonly labelledBy = computed<string | null>(() => {
        return mergeIds(this.ariaLabelledBy(), this.formControlState()?.labelledBy);
    });

    readonly resolvedAriaInvalid = computed<string | null>(() => {
        if (this.formControlState()?.invalid ?? this.invalid()) {
            return 'true';
        }
        const value = this.ariaInvalid();
        return value === null ? null : String(value);
    });

    /**
     * Constrains a vertical column to the container width. `grid-cols-1` uses `minmax(0, 1fr)` so
     * long labels wrap inside the card instead of expanding an implicit auto column beyond the
     * group. Horizontal layouts and explicit columns still take precedence.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn(
            'w-full min-w-0 gap-2',
            this.orientation() === 'horizontal'
                ? 'flex flex-wrap items-center'
                : 'grid grid-cols-1',
            this.className(),
        );
    });

    /**
     * Handles reset for the current form of mounted radios. Moving the group releases the former
     * owner. Changes to the option list and teardown cancel subscriptions and pending restoration.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            this.form();
            const release = this.nativeReset.bind(
                () => this.items().map((item) => item.getInput()?.form).find((form) => form),
                () => {
                    if (!this.usesValueAccessor) {
                        this.value.set(this.initialValue);
                    }
                    this.touched.set(false);
                    this.syncNativeSelection();
                },
            );
            cleanup(release);
        });
    }

    /**
     * Distinguishes an explicit `null` from an omitted `value` binding so a controlled group can
     * remain empty despite `defaultValue`. Track `name` separately to determine native group name
     * ownership.
     *
     * @param changes Inputs changed during this Angular pass.
     */
    ngOnChanges(changes: SimpleChanges): void {
        this.nativeFormName.onChanges(changes);
        if (changes['value']) {
            this.hasValueBinding = true;
        }
    }

    /**
     * Applies the standalone initial value before the first render, including SSR. External form
     * values and explicit bindings take precedence. Read the `FormField` name after sibling
     * directives initialize.
     */
    ngOnInit(): void {
        this.nativeFormName.initialize();
        if (!this.hasValueBinding && !this.usesValueAccessor && this.value() === null) {
            this.value.set(this.defaultValue());
        }
        this.initialValue = this.value();
    }

    /**
     * Resolves an explicit or Signal Forms name while keeping groups independent. Unnamed
     * standalone groups retain their unique IDs.
     *
     * @returns Shared name for this group's native radio inputs.
     */
    getGroupName(): string {
        return this.nativeName() || this.fallbackName;
    }

    /**
     * Combines the local disabled state with both form adapters.
     */
    isGroupDisabled(): boolean {
        return (
            this.disabled() || this.cvaDisabled() || (this.formControlState()?.disabled ?? false)
        );
    }

    /**
     * Compares string values without converting an empty string to `null`.
     */
    isChecked(value: string): boolean {
        return this.value() === value;
    }

    /**
     * Returns the original selection for each radio's native `defaultChecked`.
     */
    isInitiallyChecked(value: string): boolean {
        return this.initialValue === value;
    }

    /**
     * Applies a selection request and restores the DOM on cancellation. Browsers uncheck the
     * previous option before `change`. Resynchronize every radio even if the model is unchanged
     * because Angular skips identical `checked` bindings. Clear the parent field error only after
     * acceptance.
     *
     * @param value Requested string value.
     * @param event Original user event for DOM selections.
     * @returns Whether the selection was accepted.
     */
    select(value: string, event?: Event): boolean {
        const item = this.items().find((candidate) => candidate.value() === value);
        if (this.isGroupDisabled() || this.readonly() || (item && !this.canChoose(item))) {
            this.syncNativeSelection();
            return false;
        }
        if (this.value() !== value) {
            if (event) {
                const details = new UiRadioGroupChangeEvent(value, event);
                this.valueChangeDetails.emit(details);
                if (details.isCanceled) {
                    this.syncNativeSelection();
                    return false;
                }
            }
            this.value.set(value);
            this.onChange?.(value);
            this.formField?.dismissErrorAfterUserChange();
        }
        this.syncNativeSelection();
        return true;
    }

    /**
     * Restores native selection after a canceled change or reset without rewriting the model or
     * emitting extra DOM events.
     */
    syncNativeSelection(): void {
        for (const item of this.items()) {
            const input = item.getInput();
            if (input) {
                this.renderer.setProperty(input, 'checked', this.isChecked(item.value()));
            }
        }
    }

    /**
     * Moves selection in current DOM order, skipping unavailable options. Arrows, Home, and End
     * work in either orientation. Tab and Space stay native. Horizontal arrows mirror in RTL.
     * An arrow pressed before hydration has already moved the native selection. The queued
     * change delivers the result without stepping a second time. A queued Home or End
     * must not replace a later native choice or reclaim focus after the user left the group.
     */
    navigate(current: UiRadioGroupItemContext, event: KeyboardEvent): void {
        if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) {
            return;
        }
        const keys = ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
        if (!keys.includes(event.key)) return;
        const replay = isUiReplay(event);
        if (replay) {
            if (event.key.startsWith('Arrow')) return;
            const pendingChange = this.items().some(
                (item) => item.getInput()?.checked && !this.isChecked(item.value()),
            );
            if (pendingChange) return;
        }
        preventUiDefault(event);
        if (this.readonly() || current.isReadOnly() || this.isGroupDisabled()) {
            return;
        }
        const enabled = this.items().filter((item) => this.canChoose(item));
        if (enabled.length === 0) {
            return;
        }
        const computedDirection = this.element.ownerDocument.defaultView?.getComputedStyle(
            this.element,
        ).direction;
        const direction = computedDirection || this.element.closest('[dir]')?.getAttribute('dir');
        const rtl = direction === 'rtl';
        const backward =
            event.key === 'ArrowUp' || event.key === (rtl ? 'ArrowRight' : 'ArrowLeft');
        const index = enabled.indexOf(current);
        const targetIndex =
            event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? enabled.length - 1
                  : (index + (backward ? -1 : 1) + enabled.length) % enabled.length;
        const target = enabled[targetIndex];
        if (!target || !this.select(target.value(), event)) return;
        if (replay && !this.element.contains(this.element.ownerDocument.activeElement)) return;
        target.getInput()?.focus({ preventScroll: true });
    }

    /**
     * Excludes disabled, read-only, hidden, and inert options from selection. Native `:disabled`
     * also covers a disabled ancestor fieldset.
     */
    private canChoose(item: UiRadioGroupItemContext): boolean {
        const input = item.getInput();
        return (
            !item.isDisabled() &&
            !item.isReadOnly() &&
            !!input &&
            !input.matches(':disabled') &&
            this.isInputVisible(input)
        );
    }

    /**
     * Checks computed visibility without excluding the intentionally transparent native radio
     * beneath its styled circle. Skip items under `display: none` or with `visibility: hidden` or
     * `collapse`. Ignore opacity and avoid layout measurements. SSR uses attribute checks when
     * computed styles are unavailable.
     *
     * @param input Native radio to check.
     * @returns Whether the option is visible for keyboard navigation and `focus()`.
     */
    private isInputVisible(input: HTMLInputElement): boolean {
        if (input.closest('[hidden],[inert]')) {
            return false;
        }
        const view = input.ownerDocument.defaultView;
        if (!view?.getComputedStyle) {
            return true;
        }
        const visibility = view.getComputedStyle(input).visibility;
        if (visibility === 'hidden' || visibility === 'collapse') {
            return false;
        }
        for (let element: HTMLElement | null = input; element; element = element.parentElement) {
            const styles = view.getComputedStyle(element);
            if (styles.display === 'none' || styles.contentVisibility === 'hidden') {
                return false;
            }
        }
        return true;
    }

    /**
     * Handles focus leaving the entire group. Internal moves preserve `updateOn: 'blur'` behavior
     * for the composite control.
     */
    protected onFocusOut(event: FocusEvent): void {
        const target = event.relatedTarget;
        const view = this.element.ownerDocument.defaultView;
        if (view && target instanceof view.Node && this.element.contains(target)) {
            return;
        }
        this.markAsTouched();
    }

    /**
     * Notifies both Angular form adapters when interaction ends. Repeated blurs never change the
     * selected value.
     */
    markAsTouched(): void {
        this.touched.set(true);
        this.touch.emit();
        this.onTouched?.();
    }

    /**
     * Focuses the selected available radio or the first available one in DOM order. Forwards
     * options including `preventScroll` to the native input.
     */
    focus(options?: FocusOptions): void {
        const enabled = this.items().filter((item) => {
            const input = item.getInput();
            return (
                !item.isDisabled() &&
                input &&
                !input.matches(':disabled') &&
                this.isInputVisible(input)
            );
        });
        const target = enabled.find((item) => this.isChecked(item.value())) ?? enabled[0];
        target?.getInput()?.focus(options);
    }

    /**
     * Accepts `uiFormControl` metadata without observing the DOM. Shares descriptions, errors, and
     * required state with every radio.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formControlState.set(state);
    }

    /**
     * Accepts form values without calling `onChange`. Invalid external types reset the selection to
     * `null`.
     */
    writeValue(value: unknown): void {
        this.usesValueAccessor = true;
        this.value.set(typeof value === 'string' ? value : null);
    }

    /**
     * Stores the form callback for accepted value changes.
     */
    registerOnChange(callback: (value: string | null) => void): void {
        this.onChange = callback;
    }

    /**
     * Stores the focus exit callback separately from the value change callback.
     */
    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    /**
     * Updates CVA disablement while preserving the caller's disabled setting.
     */
    setDisabledState(disabled: boolean): void {
        this.cvaDisabled.set(disabled);
    }
}
