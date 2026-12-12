import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Aligns the avatar with the bottom of the message body, above its actions. An empty slot
 * preserves spacing in grouped messages. Supply an Avatar, photo, or initials.
 */
@Component({
    selector: 'ui-message-avatar, [uiMessageAvatar]',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                grid-column: var(--ui-message-avatar-column, 1);
                grid-row: 2;
            }
        `,
    ],
    host: {
        'data-slot': 'message-avatar',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageAvatarComponent {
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
            'flex w-fit min-w-8 shrink-0 items-center justify-center self-end overflow-hidden rounded-full bg-muted',
            this.className(),
        );
    });
}
