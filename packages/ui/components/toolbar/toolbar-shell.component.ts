import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Provides the toolbar surface and its menu colors. The border occupies the same
 * space in both modes so toggling the floating outline cannot shift the controls
 * or their panels by a pixel.
 */
@Component({
    selector: 'ui-toolbar-shell',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                --ui-navigation-menu-background: var(--toolbar, var(--background));
                --ui-navigation-menu-foreground: var(--toolbar-foreground, var(--foreground));
                --ui-navigation-menu-accent: var(--toolbar-accent, var(--accent));
                --ui-navigation-menu-accent-foreground: var(
                    --toolbar-accent-foreground,
                    var(--accent-foreground)
                );
                --ui-navigation-menu-border: var(--toolbar-border, var(--border));
                --ui-navigation-menu-ring: var(--toolbar-ring, var(--ring));

                display: block;
                width: 100%;
                transition:
                    max-width var(--ui-toolbar-shell-motion, 300ms ease),
                    border-radius var(--ui-toolbar-shell-motion, 300ms ease),
                    border-color var(--ui-toolbar-shell-motion, 300ms ease),
                    background-color var(--ui-toolbar-shell-motion, 300ms ease),
                    box-shadow var(--ui-toolbar-shell-motion, 300ms ease);
            }

            @media (prefers-reduced-motion: reduce) {
                :host {
                    transition: none;
                }
            }
        `,
    ],
    host: {
        'data-slot': 'toolbar-shell',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToolbarShellComponent {
    /**
     * Compact header state after scrolling.
     */
    readonly compact = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Blurs the shell background in compact mode.
     */
    readonly blurred = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Centers the compact surface at the configured width. A translucent background
     * requires backdrop blur to keep the menu readable over the underlying page.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'w-full border text-toolbar-foreground border-toolbar-border',
            this.compact()
                ? [
                      'shadow-sm',
                      'bg-toolbar',
                      this.blurred() &&
                          'supports-[backdrop-filter]:bg-toolbar/90 supports-[backdrop-filter]:backdrop-blur-xl',
                      'lg:max-w-[var(--ui-toolbar-compact-width,998px)]',
                      'lg:rounded-xl',
                      'rounded-b-xl',
                  ]
                : [
                      'bg-toolbar',
                      'border-x-transparent border-t-transparent',
                      'shadow-xs',
                      'lg:max-w-full',
                      'rounded-b-xl',
                  ],
            this.className(),
        );
    });
}
