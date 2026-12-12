import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Preserves the navigation width between equal side areas. The toolbar handles layout while the
 * nested menu manages focus.
 */
@Component({
    selector: 'ui-toolbar-nav',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'toolbar-nav',
        '[attr.data-compact]': 'compact()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToolbarNavComponent {
    /**
     * Exposes compact mode through `data-compact` for custom styling. Alignment stays fixed so
     * items remain in place during scrolling.
     */
    readonly compact = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Shows navigation at widths of 1,024 pixels and above.
     */
    readonly desktopOnly = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Preserves each item's minimum width to prevent adjacent actions from overlapping it.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            this.desktopOnly() ? 'hidden lg:flex' : 'flex',
            'min-w-min max-w-full flex-initial items-center justify-center gap-2',
            this.className(),
        );
    });
}
