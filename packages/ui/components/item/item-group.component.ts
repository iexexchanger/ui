import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Groups items in a list or card. Provides the default container for `Item` and `ItemSeparator`.
 */
@Component({
    selector: 'ui-item-group',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: flex;
        }
    `],
    host: {
        'data-slot': 'item-group',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiItemGroupComponent {

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved group classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex w-full min-w-0 flex-col overflow-hidden rounded-xl border bg-background',
            this.className(),
        );
    });
}
