import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Fixed outer container for the header.
 *
 * Pins the header to the top of the viewport, adds an outer margin in compact mode, and centers
 * the inner shell.
 */
@Component({
    selector: 'ui-toolbar',
    template: `<ng-content />`,
    styles: [`
        :host {
            position: fixed;
            left: 0;
            z-index: 60;
            display: flex;
            width: 100%;
            justify-content: center;
            transition: top 300ms ease;
        }

        @media (prefers-reduced-motion: reduce) {
            :host { transition: none; }
        }
    `],
    host: {
        'data-slot': 'toolbar',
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
        return cn(
            'top-0',
            this.compact() ? 'lg:top-3' : 'lg:top-0',
            this.className(),
        );
    });
}
