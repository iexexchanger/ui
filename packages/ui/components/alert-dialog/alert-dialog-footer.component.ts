import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Groups the cancel and confirm buttons in the dialog footer.
 */
@Component({
    selector: 'ui-alert-dialog-footer',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                min-width: 0;
            }
        `,
    ],
    host: {
        'data-slot': 'alert-dialog-footer',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogFooterComponent {
    /**
     * Initial CSS classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the footer.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            '-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 group-data-[size=sm]/alert-dialog-content:grid group-data-[size=sm]/alert-dialog-content:grid-cols-2 sm:flex-row sm:justify-end',
            this.className(),
        );
    });
}
