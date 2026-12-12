import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { cn } from '../../utils';
import { UiAlertDialogComponent } from './alert-dialog.component';

/**
 * Provides the alert dialog's heading and exposes its ID for accessible labeling.
 */
@Component({
    selector: 'ui-alert-dialog-title',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: block;
                min-width: 0;
            }
        `,
    ],
    host: {
        'data-slot': 'alert-dialog-title',
        role: 'heading',
        'aria-level': '2',
        '[attr.id]': 'dialog.getTitleId()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogTitleComponent {
    /**
     * Parent dialog.
     */
    protected readonly dialog = inject(UiAlertDialogComponent);

    /**
     * Initial CSS classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the title.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'text-base font-medium sm:group-data-[size=default]/alert-dialog-content:group-has-data-[slot=alert-dialog-media]/alert-dialog-content:col-start-2',
            this.className(),
        );
    });
}
