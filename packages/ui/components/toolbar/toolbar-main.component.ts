import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Arranges the brand, navigation and actions in a wrapping row. The row adjusts its
 * padding and minimum height in step with the utility row so controls stay aligned.
 */
@Component({
    selector: 'ui-toolbar-main',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: flex;
                width: 100%;
                align-items: center;
                transition:
                    padding var(--ui-toolbar-motion, 200ms ease),
                    min-height var(--ui-toolbar-motion, 200ms ease);
            }

            @media (prefers-reduced-motion: reduce) {
                :host {
                    transition: none;
                }
            }
        `,
    ],
    host: {
        'data-slot': 'toolbar-main',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToolbarMainComponent {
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
     * Spacing follows the width of the header itself, including in narrow nested containers.
     * Compact mode changes the height without scaling text or icons.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex w-full min-w-0 flex-wrap items-center gap-[clamp(0.375rem,2%,1rem)]',
            'px-[clamp(0.625rem,3%,1.25rem)]',
            this.compact() ? 'min-h-14 py-2' : 'min-h-16 py-3',
            this.className(),
        );
    });
}
