import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Header slot for the dialog title and description.
 */
@Component({
    selector: 'ui-dialog-header',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: grid;
        }
    `],
    host: {
        'data-slot': 'dialog-header',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogHeaderComponent {

    /**
     * Initial classes supplied on the host.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the dialog header.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'grid gap-2 text-center sm:text-left',
            this.className(),
        );
    });
}
