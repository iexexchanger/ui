import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import { UiItemComponent } from './item.component';

/**
 * Title of the item.
 */
@Component({
    selector: 'ui-item-title',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: block;
        }
    `],
    host: {
        'data-slot': 'item-title',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiItemTitleComponent {

    /**
     * The parent item.
     */
    private readonly item = inject(UiItemComponent, { optional: true });

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved title classes.
     */
    protected readonly hostClass = computed<string>(() => {
        const size = this.item?.getSize() ?? 'default';

        return cn(
            'truncate font-medium text-foreground',
            size === 'xs' ? 'text-xs' : 'text-sm',
            this.className(),
        );
    });
}
