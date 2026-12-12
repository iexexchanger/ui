import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Arranges the title, description, and optional action in a grid. The action spans both rows of the
 * second column. The first column can shrink on narrow screens, and nested cards keep independent
 * grids.
 */
@Component({
    selector: 'ui-card-header, [uiCardHeader]',
    template: `<ng-content />`,
    host: {
        'data-slot': 'card-header',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardHeaderComponent {
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges the default styles with the caller's classes. Custom utilities come last so they can
     * override the layout.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'group/card-header @container/card-header grid min-w-0 auto-rows-min items-start gap-1 rounded-t-xl',
            'px-(--card-spacing) has-[>[data-slot=card-action]]:grid-cols-[minmax(0,1fr)_auto]',
            'has-[>[data-slot=card-description]]:grid-rows-[auto_auto] [.border-b]:pb-(--card-spacing)',
            this.className(),
        );
    });
}
