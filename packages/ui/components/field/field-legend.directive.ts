import { computed, Directive, input } from '@angular/core';

import { cn } from '../../utils';
import type { UiFieldLegendVariant } from './field.types';

/**
 * Styles a native group legend at 16 px by default or 14 px for the compact `label` variant. Both
 * preserve the native legend and fieldset association.
 */
@Directive({
    selector: 'legend[uiFieldLegend]',
    host: {
        'data-slot': 'field-legend',
        '[attr.data-variant]': 'variant()',
        '[class]': 'hostClass()',
    },
})
export class UiFieldLegendDirective {
    /**
     * Changes the title size while retaining the native legend.
     */
    readonly variant = input<UiFieldLegendVariant>('legend');

    /**
     * Additional classes for the group title.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Uses medium weight and 6 px of bottom spacing. The `label` variant matches standard label
     * sizing in nested groups.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'm-0 mb-1.5 p-0 font-medium text-foreground',
            this.variant() === 'legend'
                ? 'text-base'
                : 'text-sm',
            this.className(),
        );
    });
}
