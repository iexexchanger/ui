import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Separates sections of a select panel.
 */
@Component({
    selector: 'ui-select-separator',
    template: ``,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'select-separator',
        role: 'separator',
        'aria-orientation': 'horizontal',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectSeparatorComponent {
    /**
     * Classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Host classes.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn('pointer-events-none -mx-1 my-1 h-px bg-border', this.className());
    });
}
