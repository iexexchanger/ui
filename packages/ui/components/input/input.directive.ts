import {
    Directive,
    InjectionToken,
    booleanAttribute,
    computed,
    inject,
    input,
    type Provider,
} from '@angular/core';

import { bindUiAriaInvalid } from '../../utils/draft-value.directive';
import { inspectSetting } from '../../utils/inspection';
import { provideFamilyDefaults } from '../../utils/family-defaults';
import type { UiInputAriaInvalid, UiInputSize } from './input.types';
import { inputVariants } from './input.variants';

/**
 * Native inputs, text inputs, select triggers and combobox fields inherit these choices.
 * Omitted fields retain their nearest ancestor value.
 */
export interface UiInputDefaults {
    /**
     * Set the size of native inputs, text fields, select triggers and combobox fields.
     * @defaultValue default
     */
    readonly uiSize?: UiInputSize;
}

/**
 * Exposes this family’s resolved overrides for development inspection or a custom host.
 */
export const UI_INPUT_DEFAULTS = new InjectionToken<UiInputDefaults>('UI_INPUT_DEFAULTS');

/**
 * Overrides only the specified settings for one injector. Register once per scope.
 * Explicit component inputs take precedence and retain their original public types.
 * @param defaults Family settings for an application, route or component subtree.
 * @param origin Name in the development inspector. Defaults to 'local provider'.
 * @example provideUiInputDefaults({ uiSize: 'sm' })
 */
export function provideUiInputDefaults(defaults: UiInputDefaults, origin?: string): Provider {
    return provideFamilyDefaults(UI_INPUT_DEFAULTS, defaults, origin);
}

/**
 * Styles a native input while preserving browser behavior and Angular Forms integration.
 *
 * The directive leaves the value, events, type, name, autocomplete, and validation to the
 * native element. Text, number, and file inputs all use the same element. Compose the label,
 * description, and validation message separately with Label, Field, or Form.
 * @uiTokens --ui-input-height --input-control-height --field-container-radius
 */
@Directive({
    selector: 'input[uiInput]',
    host: {
        'data-slot': 'input',
        '[attr.data-size]': 'uiSize()',
        '[class]': 'hostClasses()',
    },
})
export class UiInputDirective {
    /**
     * Custom utility classes for the native field. Override the default size and padding
     * without adding a wrapper.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Sets the field density independently of the native `size` attribute. Defaults to the
     * nearest configured input size or `default`. For example,
     * `uiSize="lg"` sets a 48 px height, while `[size]="30"` still sets the native width in
     * characters and works with Angular Forms.
     */
    readonly uiSize = input<UiInputSize>(
        inject(UI_INPUT_DEFAULTS, { optional: true })?.uiSize ?? 'default',
    );

    /**
     * Shorthand for marking an error with `invalid` or `[invalid]`. When enabled, sets
     * `aria-invalid="true"` and applies error styles.
     */
    readonly invalid = input(false, { transform: booleanAttribute });

    /**
     * Native ARIA state, including `grammar` and `spelling`. Preserves static attributes and
     * `[aria-invalid]` bindings during initialization. Direct `[attr.aria-invalid]` updates
     * made later survive clearing `invalid`. Use this input for repeated writes of the same
     * value, since identical native writes are indistinguishable.
     */
    readonly ariaInvalid = input<UiInputAriaInvalid | null | undefined>(undefined, { alias: 'aria-invalid' });

    /**
     * Report the effective size and manage only ARIA overrides requested by the caller.
     * An unbound native attribute remains under the application's control.
     */
    constructor() {
        inspectSetting(UI_INPUT_DEFAULTS, 'uiSize', 'default', this.uiSize);
        bindUiAriaInvalid(this.invalid, this.ariaInvalid);
    }

    /**
     * Uses the shared style factory without DOM observers or measurements. Recomputes only when
     * the caller's classes change.
     */
    protected readonly hostClasses = computed<string>(() => {
        return inputVariants({ size: this.uiSize(), className: this.className() });
    });
}
