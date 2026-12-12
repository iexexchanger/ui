import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Groups the title and short description in the dialog header.
 */
@Component({
    selector: 'ui-alert-dialog-header',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: grid;
                min-width: 0;
            }
        `,
    ],
    host: {
        'data-slot': 'alert-dialog-header',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogHeaderComponent {
    /**
     * Initial CSS classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the header.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'grid grid-rows-[auto_1fr] place-items-center gap-1.5 text-center has-data-[slot=alert-dialog-media]:grid-rows-[auto_auto_1fr] has-data-[slot=alert-dialog-media]:gap-x-4 sm:group-data-[size=default]/alert-dialog-content:place-items-start sm:group-data-[size=default]/alert-dialog-content:text-start sm:group-data-[size=default]/alert-dialog-content:has-data-[slot=alert-dialog-media]:grid-rows-[auto_1fr]',
            this.className(),
        );
    });
}
