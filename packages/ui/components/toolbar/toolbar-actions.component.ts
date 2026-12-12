import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Aligns actions to the inline end. Splits free space evenly with the brand area to keep
 * navigation centered.
 */
@Component({
    selector: 'ui-toolbar-actions',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                transition: min-width 300ms ease;
            }
            @media (prefers-reduced-motion: reduce) {
                :host {
                    transition: none;
                }
            }
        `,
    ],
    host: {
        'data-slot': 'toolbar-actions',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToolbarActionsComponent {
    /**
     * Compact header state after scrolling.
     */
    readonly compact = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Reserves only the space the actions need. Callers can set a custom minimum width for the
     * expanded area.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'ms-auto flex min-w-min max-w-full flex-1 flex-wrap items-center justify-end gap-2',
            !this.compact() && 'lg:min-w-[var(--ui-toolbar-actions-width,min-content)]',
            this.className(),
        );
    });
}
