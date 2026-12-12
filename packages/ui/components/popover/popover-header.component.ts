import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Groups the popover title and description. Tight spacing and inherited alignment keep the header
 * compact. The nearest container supplies text direction, including RTL.
 */
@Component({
    selector: 'ui-popover-header',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: flex;
        }
    `],
    host: {
        'data-slot': 'popover-header',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPopoverHeaderComponent {

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved header classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex flex-col gap-0.5 text-sm',
            this.className(),
        );
    });
}
