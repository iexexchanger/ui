import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    input,
    untracked,
} from '@angular/core';

import { cn } from '../../utils/cn';
import { UiDialogContext } from './dialog-context';

/**
 * Provides the dialog’s accessible name and exposes the title as a level-two heading.
 */
@Component({
    selector: 'ui-dialog-title',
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
        'data-slot': 'dialog-title',
        role: 'heading',
        'aria-level': '2',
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
     * Reserves room for the corner button on the title line only. The description below
     * can still use the full width of the panel.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'me-[var(--ui-dialog-close-slot,0px)] min-w-0 text-base leading-none font-medium wrap-anywhere',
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
