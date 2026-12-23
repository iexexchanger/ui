import { Directive, booleanAttribute, input, output } from '@angular/core';
import type { OnChanges, SimpleChanges } from '@angular/core';

/**
 * Controls a conditional native fieldset. Bind each field's name through nameFor and any
 * conditional required flag through requiredFor. Fieldset disabling also excludes descendants
 * from native validation and submission, as required by HTML.
 */
@Directive({
    selector: 'fieldset[uiConditionalSection]',
    exportAs: 'uiConditionalSection',
    host: {
        '[hidden]': '!active() && hideInactive()',
        '[disabled]': '!active() && disableInactive()',
    },
})
export class UiConditionalSectionDirective implements OnChanges {
    /**
     * Business condition supplied by the application.
     */
    readonly active = input.required<boolean>({ alias: 'uiConditionalSection' });
    /**
     * Hide inactive content by default.
     */
    readonly hideInactive = input(true, { transform: booleanAttribute });
    /**
     * Disable native controls while inactive by default.
     */
    readonly disableInactive = input(true, { transform: booleanAttribute });
    /**
     * Explicitly omit inactive values even when the controls remain enabled.
     */
    readonly excludeInactive = input(true, { transform: booleanAttribute });
    /**
     * Retain required constraints in inactive but enabled sections only when explicitly requested.
     */
    readonly validateInactive = input(false, { transform: booleanAttribute });
    /**
     * Clear only after a true-to-false transition, leaving initial and reset values under host control.
     */
    readonly clearInactive = input(false, { transform: booleanAttribute });
    /**
     * Requests a model reset from the application. Native values are never mutated behind Angular Forms.
     */
    readonly clear = output<void>();

    /**
     * Prevents an inactive initial render from destroying a previously saved draft.
     */
    ngOnChanges(changes: SimpleChanges): void {
        if (changes['active']?.previousValue === true && !this.active() && this.clearInactive()) {
            this.clear.emit();
        }
    }

    /**
     * Supply the result to the native name property. Empty names omit a control from FormData.
     */
    nameFor(name: string): string {
        return this.active() || !this.excludeInactive() ? name : '';
    }

    /**
     * Separates the conditional requirement from the business rule for each control.
     */
    requiredFor(required = true): boolean {
        return required && (this.active() || this.validateInactive());
    }
}
