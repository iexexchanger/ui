import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Footer slot for dialog actions.
 */
@Component({
    selector: 'ui-dialog-footer',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: flex;
        }
    `],
    host: {
        'data-slot': 'dialog-footer',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogFooterComponent {

    /**
     * Initial classes supplied on the host.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the dialog footer.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
            this.className(),
        );
    });
}
