import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Pins the toolbar to the viewport and coordinates the motion of its rows and shell.
 * The rows fold first on collapse. On expansion the shell widens first to make room
 * for the returning content. CSS transitions can reverse from the current position.
 */
@Component({
    selector: 'ui-toolbar',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                --ui-toolbar-motion: 480ms cubic-bezier(0.44, 0, 0.16, 1);
                --ui-toolbar-shell-motion: 400ms cubic-bezier(0.25, 0.56, 0.24, 1);

                position: fixed;
                left: 0;
                z-index: 60;
                display: flex;
                width: 100%;
                justify-content: center;
                transition: top var(--ui-toolbar-motion);
            }

            :host([data-compact='true']) {
                --ui-toolbar-motion: 370ms cubic-bezier(0.32, 0, 0.18, 1);
                --ui-toolbar-shell-motion: 500ms cubic-bezier(0.5, 0, 0.2, 1);
            }

            @media (prefers-reduced-motion: reduce) {
                :host([data-compact]) {
                    --ui-toolbar-motion: 0s linear;
                    --ui-toolbar-shell-motion: 0s linear;
                    transition: none;
                }
            }
        `,
    ],
    host: {
        'data-slot': 'toolbar',
        '[attr.data-compact]': 'compact()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToolbarComponent {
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
     * Computes container classes from the current inputs.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn('top-0', this.compact() ? 'lg:top-3' : 'lg:top-0', this.className());
    });
}
