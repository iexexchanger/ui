import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Holds the timestamp, delivery status, or available actions. Wrapping preserves button sizes and
 * avatar position. Outgoing messages align actions to the inline end.
 */
@Component({
    selector: 'ui-message-footer, [uiMessageFooter]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'message-footer',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageFooterComponent {
    /**
     * Additional styles follow the base classes so individual instances can override spacing and
     * size.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Recomputes classes when inputs change and resolves utility conflicts in favor of explicit
     * application styles.
     */
    protected readonly hostClasses = computed(() => {
        return cn(
            'flex max-w-full min-w-0 flex-wrap items-center gap-1 px-3 text-xs font-medium text-muted-foreground group-has-data-[variant=ghost]/message:px-0 group-data-[align=end]/message:justify-end [overflow-wrap:anywhere]',
            this.className(),
        );
    });
}
