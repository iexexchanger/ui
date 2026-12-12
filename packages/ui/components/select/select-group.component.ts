import { ChangeDetectionStrategy, Component, computed, contentChild, input } from '@angular/core';

import { cn } from '../../utils';
import { UiSelectLabelComponent } from './select-label.component';

/**
 * Groups options inside the Select panel.
 */
@Component({
    selector: 'ui-select-group',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: flex;
                flex-direction: column;
                gap: var(--ui-list-gap, 0.125rem);
            }
        `,
    ],
    host: {
        'data-slot': 'select-group',
        role: 'group',
        '[attr.aria-labelledby]': 'label()?.id ?? null',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectGroupComponent {
    protected readonly label = contentChild(UiSelectLabelComponent);

    /**
     * Classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Host classes.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn('scroll-my-1' , this.className());
    });
}
