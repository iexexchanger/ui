import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Groups related menu actions for assistive technology.
 */
@Component({
    selector: 'ui-dropdown-menu-group',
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
        'data-slot': 'dropdown-menu-group',
        role: 'group',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuGroupComponent {
    /**
     * Original custom classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Group classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn('block', this.className());
    });
}
