import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Visually separates groups of combobox options.
 */
@Component({
    selector: 'ui-combobox-separator',
    template: ``,
    styles: [
        `
            :host {
                display: block;
                flex: 0 0 auto;
                width: 100%;
            }
        `,
    ],
    host: {
        'data-slot': 'combobox-separator',
        role: 'separator',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxSeparatorComponent {
    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the group separator.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn('-mx-1 my-1 block h-px w-auto bg-border', this.className());
    });
}
