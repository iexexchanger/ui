import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Styles the label for a group of menu items.
 */
@Component({
    selector: 'ui-dropdown-menu-label',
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
        'data-slot': 'dropdown-menu-label',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuLabelComponent {
    /**
     * Aligns the label with items that have a leading icon.
     */
    readonly inset = input(false, { transform: booleanAttribute });

    /**
     * Original custom classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved label styles.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'px-1.5 py-1 text-xs font-medium text-muted-foreground',
            this.inset() && 'ps-7',
            this.className(),
        );
    });
}
