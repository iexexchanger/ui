import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Holds the main dialog content. `UiAlertDialogContentComponent` manages scrolling.
 */
@Component({
    selector: 'ui-alert-dialog-body',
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
        'data-slot': 'alert-dialog-body',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogBodyComponent {
    /**
     * Initial CSS classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes applied to the dialog body.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn('grid gap-3 text-sm leading-relaxed text-muted-foreground', this.className());
    });
}
