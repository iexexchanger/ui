import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';


import { cn, UiIdGenerator } from '../../utils';

/**
 * Labels a group in the select panel.
 */
@Component({
    selector: 'ui-select-label',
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
        'data-slot': 'select-label',
        '[attr.id]': 'id',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectLabelComponent {
    /**
     * A stable ID associates the heading with its group for screen readers.
     */
    readonly id = inject(UiIdGenerator).getId('ui-select-label-');

    /**
     * Classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Host classes.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn('px-1.5 py-1 text-xs text-muted-foreground', this.className());
    });
}
