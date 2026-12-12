import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    input,
    untracked,
} from '@angular/core';

import { cn } from '../../utils';
import { UiDialogContext } from './dialog-context';

/**
 * Title that provides the dialog’s accessible name.
 */
@Component({
    selector: 'ui-dialog-title',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: block;
        }
    `],
    host: {
        'data-slot': 'dialog-title',
        '[attr.id]': 'resolvedId()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogTitleComponent {
    /**
     * Parent dialog context.
     */
    private readonly dialog = inject(UiDialogContext);

    /**
     * ID supplied by the caller.
     */
    readonly id = input<string | null>(null);

    /**
     * Initial classes supplied on the host.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved title ID.
     */
    protected readonly resolvedId = computed<string>(() => {
        return this.id() ?? this.dialog.getFallbackTitleId();
    });

    /**
     * Classes for the title.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'text-lg font-semibold leading-none text-foreground',
            this.className(),
        );
    });

    /** Refresh the panel's accessible name for both explicit IDs and root fallback IDs. */
    constructor() {
        effect((onCleanup) => {
            const id = this.resolvedId();
            untracked(() => this.dialog.registerTitle(id));
            onCleanup(() => this.dialog.unregisterTitle(id));
        });
    }
}
