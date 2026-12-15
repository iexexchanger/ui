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
 * Links supporting text to the dialog and keeps inline links visible against muted text.
 */
@Component({
    selector: 'ui-dialog-description',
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
        'data-slot': 'dialog-description',
        '[attr.id]': 'resolvedId()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogDescriptionComponent {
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
     * Resolved description ID.
     */
    protected readonly resolvedId = computed<string>(() => {
        return this.id() ?? this.dialog.getFallbackDescriptionId();
    });

    /**
     * Classes for the dialog description.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'min-w-0 text-sm wrap-anywhere text-muted-foreground',
            '[&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground',
            this.className(),
        );
    });

    /** Unregister the current ID when it changes or the associated part is destroyed. */
    constructor() {
        effect((onCleanup) => {
            const id = this.resolvedId();
            untracked(() => this.dialog.registerDescription(id));
            onCleanup(() => this.dialog.unregisterDescription(id));
        });
    }
}
