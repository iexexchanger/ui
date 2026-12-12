import { computed, Directive, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Styles a native fieldset while preserving its legend and disabled behavior. Choice groups use a
 * smaller gap than standard fields.
 */
@Directive({
    selector: 'fieldset[uiFieldSet]',
    host: {
        'data-slot': 'field-set',
        '[class]': 'hostClass()',
    },
})
export class UiFieldSetDirective {
    /**
     * Additional fieldset classes that preserve native attributes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Removes the browser's border and minimum width. Uses a 16 px gap or 12 px for a direct choice
     * group.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'm-0 flex min-w-0 flex-col gap-4 border-0 p-0',
            'has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3',
            this.className(),
        );
    });
}
