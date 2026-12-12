import { ChangeDetectionStrategy, Component, model } from '@angular/core';

/**
 * Single-selection group within a menu.
 */
@Component({
    selector: 'ui-dropdown-menu-radio-group',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'dropdown-menu-radio-group',
        role: 'group',
    },
    exportAs: 'uiDropdownMenuRadioGroup',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuRadioGroupComponent {
    /**
     * Current group value.
     *
     * Supports `[(value)]`.
     */
    readonly value = model<string | null>(null);

    /**
     * Returns the current group value.
     */
    public getValue(): string | null {
        return this.value();
    }

    /**
     * Sets the group value.
     *
     * @param value New value.
     */
    public setValue(value: string): void {
        this.value.set(value);
    }
}
