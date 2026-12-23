import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    signal,
    input,
} from '@angular/core';

import { cn, UiIdGenerator } from '../../utils';
import type { UiFormControlDirective } from './form-control.directive';
import { UiFormComponent } from './form.component';
import { UiFormFieldComponent } from './form-field.component';
import { mergeIds } from './form.utils';

/**
 * Coordinates one form item. Generates unique IDs, builds `aria-describedby`, normalizes state, and
 * links the control to its label, hint, and message.
 */
@Component({
    selector: 'ui-form-item',
    template: `<ng-content />`,
    host: {
        'class': 'flex w-full flex-col',
        'data-slot': 'form-item',
        '[attr.data-invalid]': 'shouldShowErrorState() ? "true" : null',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.data-required]': 'isRequired() ? "true" : null',
        '[attr.data-pending]': 'isPending() ? "true" : null',
        '[class]': 'hostClass()',
    },
    exportAs: 'uiFormItem',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFormItemComponent {
    /**
     * Parent form.
     */
    private readonly form = inject(UiFormComponent, { optional: true });

    /**
     * Parent field adapter.
     */
    private readonly formField = inject(UiFormFieldComponent, { optional: true });

    /**
     * Static classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Stable ID for a form item without an explicit ID.
     */
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-form-item-');

    /**
     * Registered control.
     */
    private readonly control = signal<UiFormControlDirective | null>(null);

    /**
     * Composite groups reference the label through `aria-labelledby`. Standard fields retain native
     * `label[for]`.
     */
    private readonly labelId = signal<string | null>(null);

    /**
     * ID of the registered field description.
     */
    private readonly descriptionId = signal<string | null>(null);

    /**
     * ID of the registered validation message.
     */
    private readonly messageId = signal<string | null>(null);

    /**
     * Form item classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'space-y-2',
            this.className(),
        );
    });

    /**
     * Registers a form control.
     *
     * @param control Directive attached to the field.
     */
    public registerControl(control: UiFormControlDirective): void {
        this.control.set(control);
    }

    /**
     * Unregisters a form control.
     *
     * @param control Previously registered field directive.
     */
    public unregisterControl(control: UiFormControlDirective): void {
        if (this.control() === control) {
            this.control.set(null);
        }
    }

    /**
     * Registers the current label ID, including labels projected after initialization.
     *
     * @param id Identifier of `uiFormLabel`.
     */
    public registerLabel(id: string): void {
        this.labelId.set(id);
    }

    /**
     * Removes only the matching registration when the label disappears or changes ID.
     *
     * @param id Previously registered `uiFormLabel` ID.
     */
    public unregisterLabel(id: string): void {
        if (this.labelId() === id) {
            this.labelId.set(null);
        }
    }

    /**
     * Finds the label that supplies a composite group's accessible name.
     *
     * @returns ID of the existing label or null.
     */
    public getLabelId(): string | null {
        return this.labelId();
    }

    /**
     * Derives a stable label ID from the field's SSR-safe identifier.
     *
     * @returns Fallback `uiFormLabel` ID.
     */
    public getFallbackLabelId(): string {
        return `${this.fallbackId}-label`;
    }

    /**
     * Registers a description.
     *
     * @param id Description ID.
     */
    public registerDescription(id: string): void {
        this.descriptionId.set(id);
    }

    /**
     * Unregisters a description.
     *
     * @param id Description ID.
     */
    public unregisterDescription(id: string): void {
        if (this.descriptionId() === id) {
            this.descriptionId.set(null);
        }
    }

    /**
     * Registers a message.
     *
     * @param id Message ID.
     */
    public registerMessage(id: string): void {
        this.messageId.set(id);
    }

    /**
     * Unregisters a message.
     *
     * @param id Message ID.
     */
    public unregisterMessage(id: string): void {
        if (this.messageId() === id) {
            this.messageId.set(null);
        }
    }

    /**
     * Provides the control's fallback identifier.
     *
     * @returns Control ID.
     */
    public getFallbackControlId(): string {
        return `${this.fallbackId}-control`;
    }

    /**
     * Provides the description's fallback identifier.
     *
     * @returns Description ID.
     */
    public getFallbackDescriptionId(): string {
        return `${this.fallbackId}-description`;
    }

    /**
     * Provides the message's fallback identifier.
     *
     * @returns Message ID.
     */
    public getFallbackMessageId(): string {
        return `${this.fallbackId}-message`;
    }

    /**
     * Resolves the field identifier.
     *
     * @returns The control ID.
     */
    public getControlId(): string {
        return this.control()?.getControlId() ?? this.getFallbackControlId();
    }

    /**
     * Builds the final `aria-describedby` list.
     *
     * @param extraIds Additional references.
     * @returns Space-separated IDs or null.
     */
    public getDescribedByIds(extraIds: string | null = null): string | null {
        return mergeIds(
            extraIds,
            this.descriptionId(),
            this.shouldShowMessage() ? this.messageId() : null,
        );
    }

    /**
     * Checks raw validity using the explicit error, invalid override, and Angular control state,
     * independently of touched, dirty, or submitted flags.
     *
     * @returns True if the field is invalid.
     */
    public isInvalid(): boolean {
        const invalidOverride = this.formField?.getInvalidOverride();

        if (invalidOverride !== null && typeof invalidOverride !== 'undefined') {
            return invalidOverride;
        }

        if (this.getExplicitErrorText()) {
            return true;
        }

        return this.control()?.isInvalid() ?? false;
    }

    /**
     * Checks the field's required state.
     *
     * @returns True if the field is required.
     */
    public isRequired(): boolean {
        const requiredOverride = this.formField?.getRequiredOverride();

        if (requiredOverride !== null && typeof requiredOverride !== 'undefined') {
            return requiredOverride;
        }

        return this.control()?.isRequired() ?? false;
    }

    /**
     * Checks whether the field is available.
     *
     * @returns True if the field is disabled.
     */
    public isDisabled(): boolean {
        const disabledOverride = this.formField?.getDisabledOverride();

        if (disabledOverride !== null && typeof disabledOverride !== 'undefined') {
            return disabledOverride;
        }

        return this.control()?.isDisabled() ?? false;
    }

    /**
     * Checks field interaction.
     *
     * @returns True if the field has been touched.
     */
    public isTouched(): boolean {
        const touchedOverride = this.formField?.getTouchedOverride();

        if (touchedOverride !== null && typeof touchedOverride !== 'undefined') {
            return touchedOverride;
        }

        return this.control()?.isTouched() ?? false;
    }

    /**
     * Checks for changes from user input.
     *
     * @returns True if the field is dirty.
     */
    public isDirty(): boolean {
        const dirtyOverride = this.formField?.getDirtyOverride();

        if (dirtyOverride !== null && typeof dirtyOverride !== 'undefined') {
            return dirtyOverride;
        }

        return this.control()?.isDirty() ?? false;
    }

    /**
     * Checks for outstanding validation.
     *
     * @returns True if the field is pending.
     */
    public isPending(): boolean {
        const pendingOverride = this.formField?.getPendingOverride();

        if (pendingOverride !== null && typeof pendingOverride !== 'undefined') {
            return pendingOverride;
        }

        return this.control()?.isPending() ?? false;
    }

    /**
     * Resolves submission state from the field override, form override, or Angular form directive,
     * in that order.
     *
     * @returns True if the form has been submitted.
     */
    public isSubmitted(): boolean {
        const fieldSubmittedOverride = this.formField?.getSubmittedOverride();

        if (fieldSubmittedOverride !== null && typeof fieldSubmittedOverride !== 'undefined') {
            return fieldSubmittedOverride;
        }

        const formSubmittedOverride = this.form?.getSubmittedOverride();

        if (formSubmittedOverride !== null && typeof formSubmittedOverride !== 'undefined') {
            return formSubmittedOverride;
        }

        return this.control()?.isSubmitted() ?? false;
    }

    /**
     * Shows explicit errors immediately. Defer local validation during composition or pending
     * checks, then follow the field's timing policy until submission.
     *
     * @returns True if the field should show error styling.
     */
    public shouldShowErrorState(): boolean {
        if (this.getExplicitErrorText()) {
            return true;
        }

        if (!this.isInvalid() || this.isPending() || this.formField?.composing()) {
            return false;
        }

        if (this.isSubmitted()) return true;
        switch (this.formField?.validationTiming()) {
            case 'submit':
                return false;
            case 'blur':
                return this.isTouched();
            case 'change':
                return this.isDirty();
            default:
                return this.isTouched() || this.isDirty();
        }
    }

    /**
     * Checks message visibility.
     *
     * @returns True if the message should be displayed.
     */
    public shouldShowMessage(): boolean {
        return this.shouldShowErrorState();
    }

    /**
     * Prefers the explicit `ui-form-field` error over text generated by Angular validators.
     *
     * @returns Message text or null.
     */
    public getMessageText(): string | null {
        const explicitError = this.getExplicitErrorText();

        if (explicitError) {
            return explicitError;
        }

        if (!this.shouldShowMessage()) {
            return null;
        }

        return this.control()?.getAutoErrorMessage() ?? null;
    }

    /**
     * Reads the optional field name.
     *
     * @returns The name or null.
     */
    public getFieldName(): string | null {
        return this.formField?.getName() ?? null;
    }

    /**
     * Reads the explicit error.
     *
     * @returns Error text or null.
     */
    private getExplicitErrorText(): string | null {
        return this.formField?.getErrorOverride() ?? null;
    }
}
