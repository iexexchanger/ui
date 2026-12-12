import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * One pagination list item. Its host has the `listitem` role and sits directly inside the `list`
 * container.
 */
@Component({
    selector: 'ui-pagination-item',
    template: `
        <div [class]="itemClass()">
            <ng-content />
        </div>
    `,
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    host: {
        'data-slot': 'pagination-item',
        'role': 'listitem',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPaginationItemComponent {
    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * CSS classes for the item wrapper.
     */
    protected readonly itemClass = computed<string>(() => {
        return cn('list-none', this.className());
    });
}
