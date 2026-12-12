import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * List of pagination controls. The `list` role allows direct Angular component children with
 * `role="listitem"`.
 */
@Component({
    selector: 'ui-pagination-content',
    template: `
        <div role="list" [class]="listClass()">
            <ng-content />
        </div>
    `,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'pagination-content',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPaginationContentComponent {
    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * CSS classes for the list.
     */
    protected readonly listClass = computed<string>(() => {
        return cn('flex flex-wrap items-center justify-center gap-0.5', this.className());
    });
}
