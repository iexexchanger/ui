import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Footer spanning the full width of the item below its main row.
 */
@Component({
    selector: 'ui-item-footer',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: flex;
        }
    `],
    host: {
        'data-slot': 'item-footer',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiItemFooterComponent {

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved footer classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'col-span-full flex min-w-0 items-center gap-2 pt-1',
            this.className(),
        );
    });
}
