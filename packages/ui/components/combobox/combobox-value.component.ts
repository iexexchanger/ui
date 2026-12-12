import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Layout wrapper for selected values or chips.
 */
@Component({
    selector: 'ui-combobox-value',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'combobox-value',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxValueComponent {
    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the value wrapper.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn('flex flex-wrap items-center gap-1', this.className());
    });
}
