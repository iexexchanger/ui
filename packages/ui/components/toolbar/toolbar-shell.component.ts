import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Passes header color tokens to the nested menu. The compact shell limits width without scaling
 * text, focus rings, or dropdown panels.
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
                    max-width 300ms ease,
                    border-radius 300ms ease,
                    background-color 200ms ease,
                    box-shadow 200ms ease;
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
     * Limits width and adds blur only in compact mode. A solid background preserves readability
     * when blur is disabled.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'w-full text-toolbar-foreground border-toolbar-border',
            this.compact()
                ? [
                      'border',
                      'shadow-sm',
                      'bg-toolbar',
                      this.blurred() &&
                          'supports-[backdrop-filter]:bg-toolbar/90 supports-[backdrop-filter]:backdrop-blur-xl',
                      'lg:max-w-[var(--ui-toolbar-compact-width,998px)]',
                      'lg:rounded-xl',
                      'rounded-b-xl',
                  ]
                : ['bg-toolbar', 'border-b', 'shadow-xs', 'lg:max-w-full', 'rounded-b-xl'],
            this.className(),
        );
    });
}
