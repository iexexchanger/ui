import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Places the action at the top of the header's inline end. Logical grid placement mirrors it in RTL
 * without absolute positioning or manual offsets.
 */
@Component({
    selector: 'ui-card-action, [uiCardAction]',
    template: `<ng-content />`,
    host: {
        'data-slot': 'card-action',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardActionComponent {
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges the default styles with the caller's classes. Custom utilities come last so they can
     * override the layout.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
            this.className(),
        );
    });
}
