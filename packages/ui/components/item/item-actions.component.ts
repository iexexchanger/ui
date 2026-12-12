import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Holds the actions associated with an item.
 */
@Component({
    selector: 'ui-item-actions',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: flex;
        }
    `],
    host: {
        'data-slot': 'item-actions',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiItemActionsComponent {

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved classes for the actions.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'col-[3] flex shrink-0 items-center justify-self-end gap-2 self-center',
            this.className(),
        );
    });
}
