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
 * Descriptive text for an item.
 */
@Component({
    selector: 'ui-item-description',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: block;
        }
    `],
    host: {
        'data-slot': 'item-description',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiItemDescriptionComponent {

    /**
     * The parent item.
     */
    private readonly item = inject(UiItemComponent, { optional: true });

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved classes for the description.
     */
    protected readonly hostClass = computed<string>(() => {
        const size = this.item?.getSize() ?? 'default';

        return cn(
            'min-w-0 text-muted-foreground',
            size === 'xs' ? 'text-xs leading-4' : 'text-sm leading-5',
            this.className(),
        );
    });
}
