import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Groups the label, hint, and error in a flexible column. In horizontal fields it fills the space
 * beside the switch. Tight spacing keeps the hint close to the setting name.
 */
@Component({
    selector: 'ui-field-content',
    template: `<ng-content />`,
    host: {
        'data-slot': 'field-content',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFieldContentComponent {

    /**
     * Additional content classes that override the default column styling.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Wraps text with a 2 px gap between related lines. CSS handles sizing without subscriptions or
     * observers.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'group/field-content flex min-w-0 flex-1 flex-col gap-0.5 leading-snug',
            this.className(),
        );
    });
}
