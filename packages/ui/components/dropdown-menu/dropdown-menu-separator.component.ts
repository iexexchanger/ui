import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Menu separator.
 */
@Component({
    selector: 'ui-dropdown-menu-separator',
    template: ``,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'dropdown-menu-separator',
        role: 'separator',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuSeparatorComponent {
    /**
     * Original custom classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Separator classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn('-mx-1 my-1 h-px bg-muted', this.className());
    });
}
