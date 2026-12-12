import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Groups the item title and description.
 */
@Component({
    selector: 'ui-item-content',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: flex;
        }
    `],
    host: {
        'data-slot': 'item-content',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiItemContentComponent {

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved classes for the content area.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'col-[2] flex min-w-0 flex-1 flex-col gap-1 self-center',
            this.className(),
        );
    });
}
