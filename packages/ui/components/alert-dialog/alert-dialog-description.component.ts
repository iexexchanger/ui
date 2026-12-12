import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { cn } from '../../utils';
import { UiAlertDialogComponent } from './alert-dialog.component';

/**
 * Brief description below the dialog title. Use `ui-alert-dialog-body` for longer content.
 */
@Component({
    selector: 'ui-alert-dialog-description',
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
        'data-slot': 'alert-dialog-description',
        '[attr.id]': 'dialog.getDescriptionId()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogDescriptionComponent {
    /**
     * Parent dialog.
     */
    protected readonly dialog = inject(UiAlertDialogComponent);

    /**
     * Initial CSS classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the description.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'text-sm text-balance text-muted-foreground md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_a:hover]:text-foreground',
            this.className(),
        );
    });
}
