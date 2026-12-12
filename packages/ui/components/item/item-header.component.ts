import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Header spanning the full width of the item above its main row.
 */
@Component({
    selector: 'ui-item-header',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: flex;
        }
    `],
    host: {
        'data-slot': 'item-header',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiItemHeaderComponent {

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved header classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'col-span-full flex min-w-0 flex-col gap-2',
            this.className(),
        );
    });
}
