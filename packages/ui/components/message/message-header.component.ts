import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Displays the author or a caption above the message. `MessageContent` aligns the caption with the
 * message surface while preserving the text's reading direction. Transparent surfaces omit padding
 * so the caption lines up with the text.
 */
@Component({
    selector: 'ui-message-header, [uiMessageHeader]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'message-header',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageHeaderComponent {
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
            'flex max-w-full min-w-0 flex-wrap items-center gap-1 px-3 text-xs font-medium text-muted-foreground group-has-data-[variant=ghost]/message:px-0 [overflow-wrap:anywhere]',
            this.className(),
        );
    });
}
