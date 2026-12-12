import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Spaces related fields vertically and establishes a named CSS container for responsive layouts.
 * Nested groups use tighter gaps without DOM measurements or resize handlers.
 */
@Component({
    selector: 'ui-field-group',
    template: `<ng-content />`,
    host: {
        'data-slot': 'field-group',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFieldGroupComponent {

    /**
     * Overrides group spacing, width, and other layout properties.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Uses a 20 px gap at the top level and 16 px in nested groups. `min-w-0` lets content wrap
     * inside narrow columns.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'group/field-group @container/field-group flex w-full min-w-0 flex-col gap-5',
            'data-[slot=checkbox-group]:gap-3 *:data-[slot=field-group]:gap-4',
            this.className(),
        );
    });
}
