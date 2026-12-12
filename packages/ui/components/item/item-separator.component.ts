import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Separates adjacent items in a group.
 */
@Component({
    selector: 'ui-item-separator',
    template: ``,
    host: {
        'data-slot': 'item-separator',
        'role': 'separator',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiItemSeparatorComponent {

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved divider classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'block h-px w-full bg-border',
            this.className(),
        );
    });
}
