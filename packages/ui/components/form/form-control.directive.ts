import { injectUiText } from '../../utils/locale';
import {
    Directive,
    afterNextRender,
    afterRenderEffect,
    booleanAttribute,
    signal,
    ElementRef,
    computed,
    effect,
    inject,
    input,
} from '@angular/core';
import type {DoCheck, OnDestroy, OnInit} from '@angular/core';
import {
    AbstractControl,
    FormGroupDirective,
    FormResetEvent,
    FormSubmittedEvent,
    NgControl,
    NgForm,
    Validators,
} from '@angular/forms';
import {filter, type Subscription} from 'rxjs';

import { observeContentChanges } from '../../utils';

import {UI_FORM_CONTROL_BRIDGE} from './form.tokens';
import {UiFormItemComponent} from './form-item.component';
import {
    getFirstValidationErrorMessage,
    mergeIds,
    normalizeText,
} from './form.utils';

const CONTROL_ATTRIBUTES = ['id', 'aria-describedby', 'aria-invalid', 'aria-required', 'aria-disabled'] as const;
type ControlAttribute = typeof CONTROL_ATTRIBUTES[number];
const FOCUSABLE_CONTROL_SELECTOR = [
    'input:not([type="hidden"])',
    'textarea',
    'select',
    'button',
    '[role="combobox"]',
    '[tabindex]',
].join(', ');

/**
 * Accepts native boolean attribute syntax and preserves the absence of an override.
 *
 * @param value Bound value or static required or disabled attribute.
 * @returns Explicit boolean or null to defer to the connected form.
 */
function normalizeBooleanOverride(value: unknown): boolean | null {
    return value === null || value === undefined ? null : booleanAttribute(value);
}

/**
 * Connects a control to `ui-form-item`. Supports native input, textarea, and select elements and
 * controls with a host ControlValueAccessor. Complex controls use `UI_FORM_CONTROL_BRIDGE`. Native
 * fields receive required and disabled attributes directly. An ARIA group keeps its ID and
 * references the registered form label. Bridged wrappers pass descriptions and required state
 * to the inner control while retaining the data attributes used for styling.
 */
@Directive({
    selector: '[uiFormControl]',
    host: {
        'data-slot': 'form-control-input',
        '[attr.id]': 'nativeHost || groupHost ? resolvedId() : null',
        '[attr.aria-describedby]': 'ownsFieldSemantics ? ariaDescribedBy() : null',
        '[attr.aria-invalid]': 'formItem.shouldShowErrorState() ? "true" : null',
        '[attr.aria-required]': 'ownsFieldSemantics && formItem.isRequired() ? "true" : null',
        '[attr.disabled]': 'nativeHost && nativeDisabled() ? "" : null',
        '[attr.required]': 'nativeHost && formItem.isRequired() ? "" : null',
        '[attr.data-invalid]': 'formItem.shouldShowErrorState() ? "true" : null',
        '[attr.data-required]': 'formItem.isRequired() ? "true" : null',
        '[attr.data-disabled]': 'formItem.isDisabled() ? "true" : null',
    },
    exportAs: 'uiFormControl',
})
export class UiFormControlDirective implements OnInit, DoCheck, OnDestroy {
    private readonly translateUi = injectUiText();
    /**
     * AbstractControl updates plain properties that computed signals and effects cannot track. A
     * revision counter connects control events to reactive UI metadata without mirroring the value,
     * errors, or form state.
     */
    private readonly controlRevision = signal(0);
    private observedControl: AbstractControl<unknown> | null = null;
    private controlSubscription: Subscription | null = null;
    private observedForm: AbstractControl<unknown> | null = null;
    private formSubscription: Subscription | null = null;
    /**
     * Host element of the control directive.
     */
    private readonly hostElement: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;
    protected readonly nativeHost = /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(this.hostElement.tagName);
    private readonly focusable = signal<HTMLElement | null>(null);
    private readonly originalAttributes = new Map<ControlAttribute, string | null>();
    private stopObservingContent: (() => void) | null = null;

    /**
     * Parent form item.
     */
    protected readonly formItem = inject(UiFormItemComponent);

    /**
     * Angular Forms control on the same element.
     */
    private readonly ngControl = inject<NgControl | null>(NgControl, {
        self: true,
        optional: true,
    });

    /**
     * Parent template-driven form.
     */
    private readonly ngForm = inject(NgForm, {
        optional: true,
    });

    /**
     * Parent reactive form.
     */
    private readonly formGroupDirective = inject(FormGroupDirective, {
        optional: true,
    });

    /**
     * Bridge to the focusable element inside a custom control.
     */
    private readonly bridge = inject(UI_FORM_CONTROL_BRIDGE, {
        self: true,
        optional: true,
    });

    /**
     * A radio group's host owns the ARIA role and must keep its ID. Single-control wrappers release
     * the ID to their native input. The component's static role is already available when the
     * directive is created.
     */
    protected readonly groupHost = this.bridge !== null && this.hostElement.getAttribute('role') === 'radiogroup';

    /**
     * Native controls and radio groups are interactive hosts. A bridge on a generic
     * wrapper already forwards these attributes to the interactive child. Preserve the
     * host bindings of third-party controls that have no bridge.
     */
    protected readonly ownsFieldSemantics = this.nativeHost || this.groupHost || !this.bridge;

    /**
     * Original element ID.
     */
    private readonly initialId = this.hostElement.getAttribute('id');

    /**
     * Original `aria-describedby` value.
     */
    private readonly initialAriaDescribedBy = this.hostElement.getAttribute('aria-describedby');

    /**
     * Capture native constraints before writing host attributes. Otherwise removing an override
     * could read back its previous value.
     */
    private readonly initialRequired = this.hostElement.hasAttribute('required');
    private readonly initialDisabled = this.hostElement.hasAttribute('disabled');

    /**
     * Explicit ID override.
     */
    readonly id = input<string | null>(null);

    /**
     * Additional description IDs.
     */
    readonly describedBy = input<string | null>(null);

    /**
     * Supports dynamic `aria-describedby` on the same host. Both component and adapter receive the
     * binding so later host writes preserve the composite control's own hints. Undefined keeps the
     * original attribute. Explicit null removes the description.
     */
    readonly ariaDescription = input<string | null | undefined>(undefined, { alias: 'aria-describedby' });

    /**
     * Explicit invalid state override.
     */
    readonly invalid = input<boolean | null>(null);

    /**
     * Explicit required state override.
     */
    readonly required = input<boolean | null, unknown>(null, { transform: normalizeBooleanOverride });

    /**
     * Explicit disabled state override.
     */
    readonly disabled = input<boolean | null, unknown>(null, { transform: normalizeBooleanOverride });

    /**
     * Explicit error text takes precedence over messages derived from Angular validation errors.
     */
    readonly errorMessage = input<string | null>(null);

    /**
     * Resolved control ID.
     */
    protected readonly resolvedId = computed<string>(() => {
        return this.id()
            ?? this.initialId
            ?? this.formItem.getFallbackControlId();
    });

    /**
     * Resolved `aria-describedby` value.
     */
    protected readonly ariaDescribedBy = computed<string | null>(() => {
        return mergeIds(
            this.ariaDescription() === undefined ? this.initialAriaDescribedBy : this.ariaDescription(),
            this.describedBy(),
            this.formItem.getDescribedByIds(),
        );
    });

    constructor() {
        afterNextRender(() => {
            if (this.bridge || this.nativeHost) {
                return;
            }

            this.synchronizeFocusable();
            this.stopObservingContent = observeContentChanges(this.hostElement, () => this.synchronizeFocusable());
        });
        afterRenderEffect({write: () => {
            const element = this.focusable();
            if (!element) {
                return;
            }

            const attributes: Record<ControlAttribute, string | null> = {
                id: this.resolvedId(),
                'aria-describedby': mergeIds(this.originalAttributes.get('aria-describedby'), this.ariaDescribedBy()),
                'aria-invalid': this.formItem.shouldShowErrorState() ? 'true' : null,
                'aria-required': this.formItem.isRequired() ? 'true' : null,
                'aria-disabled': this.formItem.isDisabled() ? 'true' : null,
            };
            for (const name of CONTROL_ATTRIBUTES) {
                this.setControlAttribute(element, name, attributes[name]);
            }
        }});

        // The adapter may update another control's DOM or internal state. An effect synchronizes
        // this boundary while Angular Forms or the public model retains ownership of the value.
        effect(() => {
            this.bridge?.setUiFormControlState({
                id: this.getControlId(),
                describedBy: this.ariaDescribedBy(),
                labelledBy: this.formItem.getLabelId(),
                invalid: this.formItem.shouldShowErrorState(),
                required: this.formItem.isRequired(),
                disabled: this.formItem.isDisabled(),
            });
        });
    }

    ngOnInit(): void {
        this.formItem.registerControl(this);
        this.observeControl();
        this.observeForm();
    }

    /** Check references only. Rebuild subscriptions when the form or its control is replaced. */
    ngDoCheck(): void {
        this.observeControl();
        this.observeForm();
    }

    /**
     * Subscribes only to reactive and template-driven form events. Signal Forms supplies a
     * compatible NgControl whose getters already read signals. Computed values and effects track
     * these reads directly.
     */
    private observeControl(): void {
        const candidate = this.ngControl?.control;
        const control = candidate instanceof AbstractControl ? candidate : null;
        if (control === this.observedControl) {
            return;
        }

        this.controlSubscription?.unsubscribe();
        this.observedControl = control;
        this.controlSubscription = control?.events.subscribe(() => this.refreshControlState()) ?? null;
        this.refreshControlState();
    }

    private observeForm(): void {
        const form: AbstractControl<unknown> | null = (this.ngForm ?? this.formGroupDirective)?.control ?? null;
        if (form === this.observedForm) {
            return;
        }

        this.formSubscription?.unsubscribe();
        this.observedForm = form;
        // Only submission and reset need root form events. Other parent events would refresh every
        // field on each neighboring edit. Resubscribe when `[formGroup]` changes even if the child
        // FormControl is reused.
        this.formSubscription = form?.events.pipe(
            filter((event) => event instanceof FormSubmittedEvent || event instanceof FormResetEvent),
        ).subscribe(() => this.refreshControlState()) ?? null;
        this.refreshControlState();
    }

    private refreshControlState(): void {
        this.controlRevision.update((revision) => revision + 1);
    }

    ngOnDestroy(): void {
        this.stopObservingContent?.();
        this.stopObservingContent = null;
        this.controlSubscription?.unsubscribe();
        this.controlSubscription = null;
        this.observedControl = null;
        this.formSubscription?.unsubscribe();
        this.formSubscription = null;
        this.observedForm = null;
        this.formItem.unregisterControl(this);
        this.bridge?.setUiFormControlState(null);
        this.restoreFocusableAttributes();
    }

    /** A conditional input can change without replacing the outer component. */
    private synchronizeFocusable(): void {
        const element = this.hostElement.querySelector<HTMLElement>(FOCUSABLE_CONTROL_SELECTOR);
        if (element === this.focusable()) {
            return;
        }

        this.restoreFocusableAttributes();
        // Keep the original descriptions separately for each new element.
        if (element) {
            for (const name of CONTROL_ATTRIBUTES) {
                this.originalAttributes.set(name, element.getAttribute(name));
            }
        }
        this.focusable.set(element);
    }

    /** Restores the previous element's attributes before moving the binding or destroying the directive. */
    private restoreFocusableAttributes(): void {
        const element = this.focusable();
        if (element) {
            for (const [name, value] of this.originalAttributes) {
                this.setControlAttribute(element, name, value);
            }
        }
        this.originalAttributes.clear();
    }

    /** Skips DOM writes when the semantic state is unchanged. */
    private setControlAttribute(element: HTMLElement, name: ControlAttribute, value: string | null): void {
        if (element.getAttribute(name) === value) {
            return;
        }
        if (value === null) {
            element.removeAttribute(name);
        } else {
            element.setAttribute(name, value);
        }
    }

    /**
     * Resolves the field identifier.
     *
     * @returns The control ID.
     */
    getControlId(): string {
        return this.resolvedId();
    }

    /**
     * Checks control validity.
     *
     * @returns True if the control is invalid.
     */
    isInvalid(): boolean {
        this.controlRevision();
        const invalidOverride = this.invalid();

        if (invalidOverride !== null && typeof invalidOverride !== 'undefined') {
            return invalidOverride;
        }

        return this.ngControl?.invalid ?? false;
    }

    /**
     * Checks the required constraint.
     *
     * @returns True if the control is required.
     */
    isRequired(): boolean {
        this.controlRevision();
        const requiredOverride = this.required();

        if (requiredOverride !== null && typeof requiredOverride !== 'undefined') {
            return requiredOverride;
        }

        if (this.initialRequired) {
            return true;
        }

        const control = this.ngControl?.control;

        if (!control) {
            return false;
        }

        return control.hasValidator(Validators.required)
            || control.hasValidator(Validators.requiredTrue);
    }

    /**
     * Checks control availability.
     *
     * @returns True if the control is disabled.
     */
    isDisabled(): boolean {
        this.controlRevision();
        const disabledOverride = this.disabled();

        if (disabledOverride !== null && typeof disabledOverride !== 'undefined') {
            return disabledOverride;
        }

        return (this.ngControl?.disabled ?? false) || this.initialDisabled;
    }

    /**
     * Applies native disabling alongside Angular Forms and Signal Forms. An enclosing fieldset can
     * still disable the control independently.
     *
     * @returns Whether the actual field is disabled, regardless of styling.
     */
    protected nativeDisabled(): boolean {
        this.controlRevision();
        return this.formItem.isDisabled() || (this.ngControl?.disabled ?? false);
    }

    /**
     * Checks interaction state.
     *
     * @returns True if the control has been touched.
     */
    isTouched(): boolean {
        this.controlRevision();
        return this.ngControl?.touched ?? false;
    }

    /**
     * Checks for user edits.
     *
     * @returns True if the control is dirty.
     */
    isDirty(): boolean {
        this.controlRevision();
        return this.ngControl?.dirty ?? false;
    }

    /**
     * Checks validation progress.
     *
     * @returns True if validation is pending.
     */
    isPending(): boolean {
        this.controlRevision();
        return this.ngControl?.pending ?? false;
    }

    /**
     * Checks the parent form's submission state.
     *
     * @returns True if the form has been submitted.
     */
    isSubmitted(): boolean {
        this.controlRevision();
        return (this.formGroupDirective?.submitted ?? false) || (this.ngForm?.submitted ?? false);
    }

    /**
     * Prefers an explicit `errorMessage` over text derived from Angular validation errors.
     *
     * @returns Error text or null.
     */
    getAutoErrorMessage(): string | null {
        this.controlRevision();
        const explicitMessage = normalizeText(this.errorMessage());

        if (explicitMessage) {
            return explicitMessage;
        }

        return getFirstValidationErrorMessage(this.ngControl?.errors, this.translateUi);
    }
}
