import { bindUiDraftText } from '../../utils/draft-value.directive';
import { Directive, ElementRef, afterRenderEffect, inject } from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { UiInputGroupInputDirective } from '../input-group/input-group-input.directive';
import { UI_NUMBER_FIELD } from './number-field.context';
import type { UiNumberFieldContext } from './number-field.context';

/**
 * Native text input with spinbutton semantics and a localized draft. Omits `name` so only
 * NumberField's canonical input contributes to `FormData`. Write the value only when it changes to
 * preserve the caret during typing.
 */
@Directive({
    selector: 'input[uiNumberFieldInput]',
    hostDirectives: [{ directive: UiInputGroupInputDirective, inputs: ['class'] }],
    host: {
        type: 'text',
        role: 'spinbutton',
        'data-slot': 'number-field-input',
        '[attr.id]': 'field.inputId()',
        '[attr.value]': 'field.displayValue()',
        '[attr.name]': 'null',
        '[attr.form]': 'field.formId()',
        '[attr.inputmode]': 'field.inputMode()',
        '[attr.autocomplete]': 'field.autocomplete()',
        '[attr.aria-label]': 'field.ariaLabel()',
        '[attr.aria-labelledby]': 'field.labelledBy()',
        '[attr.aria-describedby]': 'field.describedBy()',
        '[attr.aria-valuenow]': 'field.ariaValue()',
        '[attr.aria-valuemin]': 'field.minimum()',
        '[attr.aria-valuemax]': 'field.maximum()',
        '[attr.aria-valuetext]': 'field.ariaValueText()',
        '[attr.aria-invalid]': 'field.isInvalid() ? "true" : null',
        '[attr.aria-required]': 'field.isRequired() ? "true" : null',
        '[attr.aria-readonly]': 'field.readonly() ? "true" : null',
        '[disabled]': 'field.isDisabled()',
        '[readOnly]': 'field.readonly()',
        '[required]': 'field.isRequired()',
        '[placeholder]': 'field.placeholder()',
        '(input)': 'field.handleInput($event)',
        '(focus)': 'field.handleInputFocus()',
        '(blur)': 'field.handleInputBlur($event)',
        '(keydown)': 'field.handleKeydown($event)',
        '(compositionstart)': 'field.handleComposition(true, $event)',
        '(compositionend)': 'field.handleComposition(false, $event)',
    },
})
export class UiNumberFieldInputDirective implements OnInit, OnDestroy {
    protected readonly field = inject(UI_NUMBER_FIELD);
    private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
    private releaseInput: (() => void) | null = null;

    /**
     * Synchronizes native validity after rendering. Let replay deliver any unformatted
     * server edit before the formatter takes ownership of subsequent model writes.
     */
    constructor() {
        bindUiDraftText(this.element, this.field.displayValue);
        afterRenderEffect(() => {
            this.element.setCustomValidity(this.field.validationMessage());
        });
    }

    /**
     * Checks which root owns the projected content without walking the DOM or crossing nested
     * fields.
     */
    isOwnedBy(field: UiNumberFieldContext): boolean {
        return this.field === field;
    }

    /**
     * Registers native focus and form ownership once the directive exists.
     */
    ngOnInit(): void {
        this.releaseInput = this.field.registerInput(this.element);
    }

    /**
     * Releases the registration when the custom layout is removed.
     */
    ngOnDestroy(): void {
        this.releaseInput?.();
    }
}
