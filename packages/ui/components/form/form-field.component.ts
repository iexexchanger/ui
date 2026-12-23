import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    computed,
    inject,
    linkedSignal,
    input,
    output,
    signal,
} from '@angular/core';

import {normalizeText} from './form.utils';

/**
 * The default reveals local errors after an edit, blur or submit. Other policies postpone the
 * first announcement until the named interaction. Submission always reveals settled errors.
 */
export type UiValidationTiming = 'interaction' | 'change' | 'blur' | 'submit';

/**
 * Adapts one field's state from Angular Forms, Signal Forms, or an external validation source
 * without introducing another form runtime. Can hide a server or external error locally after an
 * accepted user edit. Cancelable composite controls confirm their changes separately from native
 * input events.
 */
@Component({
    selector: 'ui-form-field',
    template: `<ng-content />`,
    host: {
        class: 'block w-full',
        'data-slot': 'form-field',
        '(compositionstart)': 'composing.set(true)',
        '(compositionend)': 'finishComposition($event)',
        '(input)': 'onNativeValueChange($event)',
        '(change)': 'onNativeValueChange($event)',
    },
    exportAs: 'uiFormField',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFormFieldComponent {
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /**
     * Field name.
     */
    readonly name = input<string | null>(null);

    /**
     * Explicit invalid state override.
     */
    readonly invalid = input<boolean | null>(null);

    /**
     * Explicit required state override.
     */
    readonly required = input<boolean | null>(null);

    /**
     * Explicit disabled state override.
     */
    readonly disabled = input<boolean | null>(null);

    /**
     * Explicit override for touched state.
     */
    readonly touched = input<boolean | null>(null);

    /**
     * Explicit override for user edits.
     */
    readonly dirty = input<boolean | null>(null);

    /**
     * Explicit override for pending validation.
     */
    readonly pending = input<boolean | null>(null);

    /**
     * Explicit override for form submission.
     */
    readonly submitted = input<boolean | null>(null);

    /**
     * When to show local errors. Explicit server messages remain visible until a committed edit.
     */
    readonly validationTiming = input<UiValidationTiming>('interaction');

    /**
     * While composing, keep the previously announced error until the browser accepts the edit.
     */
    readonly composing = signal(false);

    /**
     * Ends composition even when cancelled. Some browsers do not emit a final input event.
     */
    protected finishComposition(event: CompositionEvent): void {
        this.composing.set(false);
        if (event.data) {
            this.onNativeValueChange(event);
        }
    }

    /**
     * Explicit error from a server, Signal Forms, or another validation source.
     */
    readonly error = input<string | null>(null);

    /** A new validation attempt may return identical text without an intervening null. */
    readonly errorRevision = input<string | number>(0);

    /**
     * Hides the current explicit error on user input by default. Once correction begins, dismiss
     * the previous server message and error styling until the next validation attempt.
     */
    readonly autoDismissErrorOnInput = input<boolean>(true);

    /**
     * Optional notification when an error is hidden locally. Use it to remove the error from parent
     * state as well.
     */
    readonly errorDismissed = output<string>();

    /**
     * Text of the locally dismissed error. A different message returned after resubmission becomes
     * visible again.
     */
    private readonly dismissedErrorText = linkedSignal({
        source: () => ({ error: normalizeText(this.error()), revision: this.errorRevision() }),
        computation: (): string | null => null,
    });

    /**
     * Normalized source error text.
     */
    private readonly normalizedError = computed<string | null>(() => {
        return normalizeText(this.error());
    });

    /**
     * Whether the current error is hidden locally.
     */
    private readonly isCurrentErrorDismissed = computed<boolean>(() => {
        const error = this.normalizedError();

        return error !== null && this.dismissedErrorText() === error;
    });

    /**
     * Error text currently visible.
     */
    private readonly visibleError = computed<string | null>(() => {
        if (this.isCurrentErrorDismissed()) {
            return null;
        }

        return this.normalizedError();
    });

    /**
     * Reads the field name.
     *
     * @returns The name or null.
     */
    public getName(): string | null {
        return normalizeText(this.name());
    }

    /**
     * Temporarily suppresses the invalid override when an edit hides the external error. This keeps
     * `[invalid]="hasError()" [error]="errorMessage()"` in sync.
     *
     * @returns The invalid override or null.
     */
    public getInvalidOverride(): boolean | null {
        if (this.isCurrentErrorDismissed() && this.invalid() === true) {
            return false;
        }

        return this.invalid();
    }

    /**
     * Reads the field's required override.
     *
     * @returns The required flag or null.
     */
    public getRequiredOverride(): boolean | null {
        return this.required();
    }

    /**
     * Reads the field's disabled override.
     *
     * @returns The disabled flag or null.
     */
    public getDisabledOverride(): boolean | null {
        return this.disabled();
    }

    /**
     * Reads the field's touched override.
     *
     * @returns The touched flag or null.
     */
    public getTouchedOverride(): boolean | null {
        return this.touched();
    }

    /**
     * Reads the field's dirty override.
     *
     * @returns The dirty flag or null.
     */
    public getDirtyOverride(): boolean | null {
        return this.dirty();
    }

    /**
     * Reads the field's pending override.
     *
     * @returns The pending flag or null.
     */
    public getPendingOverride(): boolean | null {
        return this.pending();
    }

    /**
     * Reads the field's submission override.
     *
     * @returns The submitted flag or null.
     */
    public getSubmittedOverride(): boolean | null {
        return this.submitted();
    }

    /**
     * Reads the explicit error while it is visible. Editing the field temporarily hides the current
     * message.
     *
     * @returns Error text or null.
     */
    public getErrorOverride(): string | null {
        return this.visibleError();
    }

    /**
     * Hides errors on native input except for cancelable controls. Their input arrives before
     * `checkedChangeDetails` or `valueChangeDetails` resolves, so the control notifies the adapter
     * only after acceptance. The original events continue bubbling unchanged.
     *
     * @param event Native input or change event from the inner field.
     */
    protected onNativeValueChange(event: Event): void {
        if (this.composing() || ('isComposing' in event && event.isComposing === true)) {
            return;
        }
        const target = event.target;
        const view = this.hostElement.ownerDocument.defaultView;
        if (view && target instanceof view.Element && target.hasAttribute('data-ui-form-managed-change')) {
            return;
        }
        this.dismissErrorAfterUserChange();
    }

    /**
     * Hides the current explicit error locally after a user edit. Composite controls call this
     * directly after accepting a selection because events from a body portal do not bubble through
     * the field host.
     */
    public dismissErrorAfterUserChange(): void {
        if (!this.autoDismissErrorOnInput()) {
            return;
        }

        const error = this.normalizedError();

        if (!error || this.isCurrentErrorDismissed()) {
            return;
        }

        this.dismissedErrorText.set(error);

        const fieldName = this.getName();

        if (fieldName) {
            this.errorDismissed.emit(fieldName);
        }
    }
}
