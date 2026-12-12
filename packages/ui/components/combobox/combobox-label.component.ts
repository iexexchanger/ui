import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { cn, UiIdGenerator } from '../../utils';

/**
 * Label for an option group.
 */
@Component({
    selector: 'ui-combobox-label',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'combobox-label',
        '[attr.id]': 'id',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxLabelComponent {
    readonly id = inject(UiIdGenerator).getId('ui-combobox-label-');
    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the group label.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'px-[var(--ui-option-padding-x,0.625rem)] py-2 text-xs font-medium text-muted-foreground',
            this.className(),
        );
    });
}
