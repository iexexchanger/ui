import { inspectSetting } from '../../utils/inspection';
import {
    Directive,
    ElementRef,
    InjectionToken,
    Renderer2,
    booleanAttribute,
    computed,
    effect,
    inject,
    input,
    type Provider,
} from '@angular/core';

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
    private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private ownsAriaInvalid = false;
    private originalAriaInvalid: string | null = null;
    private managedAriaInvalid: string | null = null;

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
     * Manages ARIA only when the caller explicitly enables the directive's API.
     *
     * A permanent host binding set to `null` would erase the caller's initial
     * `[attr.aria-invalid]` binding. Leave native attributes intact and use `Renderer2` only
     * for explicitly requested changes. Angular disposes of the effect automatically. It also
     * runs during SSR.
     */
    constructor() {
        inspectSetting(UI_INPUT_DEFAULTS, 'uiSize', 'default', this.uiSize);
        effect(() => {
            const invalid = this.invalid();
            const ariaInvalid = this.ariaInvalid();
            if (!invalid && ariaInvalid === undefined) {
                this.releaseAriaInvalid();
                return;
            }

            if (!this.ownsAriaInvalid) {
                this.originalAriaInvalid = this.element.getAttribute('aria-invalid');
                this.ownsAriaInvalid = true;
            }
            this.managedAriaInvalid = invalid ? 'true' : ariaInvalid === null ? null : String(ariaInvalid);
            this.writeAriaInvalid(this.managedAriaInvalid);
        });
    }

    /**
     * Removes the temporary override without replacing subsequent native changes by the caller.
     * Restore the original attribute only while the DOM still holds the directive's last value.
     * This avoids observing browser mutations during SSR.
     */
    private releaseAriaInvalid(): void {
        if (!this.ownsAriaInvalid) {
            return;
        }
        if (this.element.getAttribute('aria-invalid') === this.managedAriaInvalid) {
            this.writeAriaInvalid(this.originalAriaInvalid);
        }
        this.ownsAriaInvalid = false;
    }

    /**
     * Updates only the managed ARIA attribute and skips redundant writes.
     *
     * @param value Error state as a string, or `null` to remove the attribute.
     */
    private writeAriaInvalid(value: string | null): void {
        if (this.element.getAttribute('aria-invalid') === value) {
            return;
        }
        if (value === null) {
            this.renderer.removeAttribute(this.element, 'aria-invalid');
        } else {
            this.renderer.setAttribute(this.element, 'aria-invalid', value);
        }
    }

    /**
     * Uses the shared style factory without DOM observers or measurements. Recomputes only when
     * the caller's classes change.
     */
    protected readonly hostClasses = computed<string>(() => {
        return inputVariants({ size: this.uiSize(), className: this.className() });
    });
}
