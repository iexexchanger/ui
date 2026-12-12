import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UiIconComponent } from '../../utils/icon.component';
import { Ellipsis } from '@lucide/icons';

import { cn } from '../../utils';

/**
 * Displays a decorative gap between page ranges.
 */
@Component({
    selector: 'ui-pagination-ellipsis',
    imports: [UiIconComponent],
    template: `
        <span aria-hidden="true" [class]="ellipsisClass()">
            <ui-icon [icon]="ellipsisIcon" class="text-xs" />
        </span>
    `,
    styles: [
        `
            :host {
                display: inline-flex;
            }
        `,
    ],
    host: {
        'data-slot': 'pagination-ellipsis',
        'aria-hidden': 'true',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPaginationEllipsisComponent {
    /**
     * Icon representing omitted pages.
     */
    protected readonly ellipsisIcon = Ellipsis;

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Styles for the decorative page gap.
     */
    protected readonly ellipsisClass = computed<string>(() => {
        return cn(
            'inline-flex size-8 items-center justify-center [&_ui-icon]:inline-flex [&_svg]:size-4!',
            this.className(),
        );
    });
}
