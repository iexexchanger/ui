import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { UiLocalizedAriaDirective } from '../../utils/localized-aria.directive';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Injector,
    afterRenderEffect,
    inject,
    booleanAttribute,
    computed,
    forwardRef,
    input,
    model,
    output,
    signal,
    viewChild,
} from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import { X } from '@lucide/icons';
import { FORM_FIELD } from '@angular/forms/signals';
import type { FormValueControl } from '@angular/forms/signals';

import { UiButtonComponent } from '../button';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { mergeIds } from '../form/form.utils';
import { cn } from '../../utils';
import { UI_INPUT_DEFAULTS, UiInputDirective } from './input.directive';
import { inputSizeVariants } from './input.variants';
import type { UiInputSize, UiTextInputMode, UiTextInputType } from './input.types';
import { UiNativeResetScheduler } from '../../utils/native-reset';

/**
 * Adds a string signal model and an optional clear button to the native Input.
 *
 * Integrates with `uiFormControl` and Signal Forms. Native labels and ARIA attributes target
 * the focusable input inside the wrapper. Use `input[uiInput]` for the full range of native
 * types and Reactive Forms.
 */
@Component({
    selector: 'ui-text-input',
    providers: [{ provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiTextInputComponent) }],
    imports: [UiDraftValueDirective, UiLocalizedAriaDirective, UiInputDirective, UiButtonComponent, UiControlGlyphComponent],
    templateUrl: './text-input.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        'data-slot': 'text-input',
        '[attr.data-size]': 'size()',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-labelledby]': 'null',
        '[attr.data-readonly]': 'readonly() ? "true" : null',
        '[attr.data-disabled]': 'effectiveDisabled() ? "true" : null',
        '[attr.data-invalid]': 'effectiveInvalid() ? "true" : null',
        '[class]': 'hostClasses()',
    },
})
export class UiTextInputComponent implements UiFormControlBridge, FormValueControl<string> {
    private readonly nativeReset = new UiNativeResetScheduler();
    protected readonly formControlState = signal<UiFormControlState | null>(null);
    private readonly inputElement = viewChild<ElementRef<HTMLInputElement>>('inputElement');
    protected readonly closeIcon = X;

    /**
     * String model for `[(value)]` and the Signal Forms adapter. Programmatic updates emit no
     * synthetic input events.
     */
    readonly value = model<string>('');

    /**
     * Notifies Signal Forms when editing ends on blur. Keeping this separate from `valueChange`
     * supports validation and updates on blur.
     */
    readonly touch = output<void>();

    /**
     * Field and clear button size. Choose `xs`, `sm`, `default`/`md`, `lg`, or `xl`. The
     * default 40 px height gives standard forms more room. Omit this setting to inherit
     * the nearest configured input size.
     */
    readonly size = input<UiInputSize>(
        inject(UI_INPUT_DEFAULTS, { optional: true })?.uiSize ?? 'default',
    );

    /**
     * ID of the underlying input for native label association. The wrapper omits the ID so the
     * label targets the focusable element.
     */
    readonly id = input<string | null>(null);

    /**
     * Native field name used in `FormData`. An absent name omits the attribute instead of
     * rendering the string `"null"`.
     */
    readonly name = input('');

    /**
     * Text input type compatible with the string model and clear action. Apply `uiInput`
     * directly to file, date, and number inputs.
     */
    readonly type = input<UiTextInputType>('text');

    /**
     * Hint for an empty field. Supply the accessible name separately with a label or ARIA. A
     * single space enables `:placeholder-shown` for an overlay label.
     */
    readonly placeholder = input<string>('');

    /**
     * Native autocomplete hint, such as `email` or `given-name`. Defaults to the browser's own
     * autofill policy.
     */
    readonly autocomplete = input<string | null>(null);

    /**
     * Hints which on-screen keyboard to display without changing the field value. The clear
     * button's logical position is independent of the keyboard layout.
     */
    readonly inputMode = input<UiTextInputMode | null>(null, { alias: 'inputmode' });

    /**
     * Prevents editing and user actions in combination with the form's disabled state. Disabled
     * fields leave the native tab order, while read-only fields remain focusable.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Allows focus, selection, and copying while preventing editing and clearing. Read-only
     * fields retain the standard field styles.
     */
    readonly readonly = input(false, { transform: booleanAttribute });

    /**
     * Standalone error state. When `uiFormControl` is connected, the form bridge determines
     * when to show errors. Native `aria-invalid` and error colors update together.
     */
    readonly invalid = input(false, { transform: booleanAttribute });

    /**
     * Enables the native required constraint. Form metadata can also make the field required.
     */
    readonly required = input(false, { transform: booleanAttribute });

    /**
     * Shows a compact clear button only for an editable, nonempty field. The button and its
     * spacing scale with the selected Input density.
     */
    readonly clearable = input(false, { transform: booleanAttribute });

    /**
     * Accessible name passed directly to the focusable input. Prefer a `for`/`id` association
     * when a visible label is available.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });

    /**
     * IDs of elements that name the inner input. The attribute is removed from the nonfocusable
     * wrapper.
     */
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });

    /**
     * Description IDs are combined with messages from the connected form. The shared form
     * adapter utility removes duplicate IDs.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });

    /**
     * Wrapper classes for width and grid placement. Use `inputClass` to size the field itself.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Utilities that override the default Input styles on the native field. The clear button
     * stays vertically centered at custom heights.
     */
    readonly inputClass = input<string | null>(null);

    /**
     * Combines the local disabled state with the external form state. Disconnecting the bridge
     * restores control to the component inputs.
     */
    protected readonly effectiveDisabled = computed<boolean>(() => {
        return this.disabled() || (this.formControlState()?.disabled ?? false);
    });

    /**
     * Respects the form adapter's error display policy. Standalone fields use their own
     * `invalid` input.
     */
    protected readonly effectiveInvalid = computed<boolean>(() => {
        return this.formControlState()?.invalid ?? this.invalid();
    });

    /**
     * Keeps `required` and `aria-required` in sync on the native field. Form metadata cannot
     * override an explicit requirement on the component.
     */
    protected readonly effectiveRequired = computed<boolean>(() => {
        return this.required() || (this.formControlState()?.required ?? false);
    });

    /**
     * Preserves the caller's descriptions alongside form hints and errors. Removes the
     * attribute when there are no IDs to reference.
     */
    protected readonly describedBy = computed<string | null>(() => {
        return mergeIds(this.formControlState()?.describedBy, this.ariaDescribedBy());
    });

    /**
     * Avoids an extra tab stop for empty, read-only, or disabled fields. The native button also
     * honors the current disabled state of the form.
     */
    protected readonly shouldShowClear = computed<boolean>(() => {
        return this.clearable() && !this.effectiveDisabled() && !this.readonly() && this.value().length > 0;
    });

    /**
     * Reserves space for the clear button at the inline end. Height and base padding come from
     * the same `uiInput` directive.
     */
    protected readonly resolvedInputClass = computed<string>(() => {
        return cn(
            this.shouldShowClear() && 'pe-[calc(var(--ui-input-action-size)+2*var(--ui-input-action-gap))] [&::-webkit-search-cancel-button]:appearance-none',
            this.inputClass(),
        );
    });

    /**
     * Positions the clear button at the inline end and scales it with the field. Shared CSS
     * tokens set the square button size, gap, and icon size.
     */
    protected readonly clearButtonClass = computed<string>(() => {
        return cn(
            'absolute top-1/2 -translate-y-1/2 end-[var(--ui-input-action-gap)] size-[var(--ui-input-action-size)]',
            '[--ui-button-fa-icon-size:var(--ui-input-icon-size)]',
        );
    });

    /**
     * Lets the caller control the wrapper width without imposing fixed dimensions. Recomputes
     * the class list only when the input changes.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn('group block w-full min-w-0', inputSizeVariants(this.size()), this.className());
    });

    /**
     * Synchronizes the string model after the browser completes its native form reset.
     *
     * The shared scheduler checks the field's current form at event time, even if the field has
     * moved, then waits for the browser's default action and Angular's render. Signal Forms
     * owns the model, so reset reconciles the inner input with the final model value. The
     * optional token leaves the Signal Forms directive out of standalone input bundles.
     * Cancellation, a change of form owner, or destruction prevents the write. Pending work
     * counts toward zoneless stability. On the server, `afterRenderEffect` skips browser
     * listeners.
     */
    constructor() {
        const injector = inject(Injector);
        afterRenderEffect((onCleanup) => {
            // Look up the form after the directive and component exist to avoid a circular
            // constructor dependency between the custom control and `FormField`.
            const signalField = injector.get(FORM_FIELD, null, { self: true });
            const release = this.nativeReset.bind(
                () => this.inputElement()?.nativeElement.form,
                () => {
                    const element = this.inputElement()?.nativeElement;
                    if (element) {
                        const value = signalField ? signalField.state().value() : element.value;
                        if (typeof value === 'string') {
                            this.setValue(value);
                        }
                    }
                },
            );
            onCleanup(release);
        });
    }

    /**
     * Accepts form metadata without writing directly to the inner DOM.
     *
     * @param state Form state, or `null` to disconnect the form.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formControlState.set(state);
    }

    /**
     * Updates the model and the native field synchronously.
     *
     * Input normalizers may produce the previous model value even though the browser already
     * displays the raw text. A signal write alone would skip rendering in that case. Explicit
     * synchronization restores the normalized text without dispatching a synthetic input event.
     *
     * @param value Normalized string value.
     */
    setValue(value: string): void {
        const element = this.inputElement()?.nativeElement;

        if (element !== undefined && element.value !== value) {
            element.value = value;
        }

        this.value.set(value);
    }

    /**
     * Forwards focus to the native field for the form API and programmatic navigation. Pass
     * `preventScroll` to preserve the page position.
     */
    focus(options?: FocusOptions): void {
        this.inputElement()?.nativeElement.focus(options);
    }

    /**
     * Updates the string model in response to a native input event.
     *
     * @param element Native input element checked by the template compiler.
     */
    protected handleInput(element: HTMLInputElement): void {
        if (this.effectiveDisabled() || this.readonly()) {
            return;
        }
        this.value.set(element.value);
    }

    /**
     * Clears the value and restores focus without scrolling the page.
     *
     * Check the current state to ignore late events after the field becomes disabled. Restore
     * focus before the next render removes the button from the DOM.
     *
     * @param event Event that activated the clear button.
     */
    protected clearValue(event: MouseEvent): void {
        event.preventDefault();
        event.stopPropagation();
        if (this.effectiveDisabled() || this.readonly()) {
            return;
        }
        this.value.set('');
        this.inputElement()?.nativeElement.focus({ preventScroll: true });
    }
}
