import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Sets the hit target, padding and chevron spacing for horizontal navigation.
 * Both toolbar modes use the same measurements so the menu stays usable while
 * the shell changes width. Side padding contracts on narrow screens.
 */
@Component({
    selector: 'ui-toolbar-nav',
    template: `
        <ng-content />
    `,
    styles: `
        :host {
            --ui-navigation-menu-item-height: 2.5rem;
            --ui-navigation-menu-item-padding: clamp(0.5rem, 1.125vw, 0.875rem);
            --ui-navigation-menu-item-gap: 0.375rem;
            --ui-navigation-menu-chevron-gap: 0.5rem;
            --ui-navigation-menu-chevron-size: 0.75rem;
        }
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
