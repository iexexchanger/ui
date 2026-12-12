import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Groups related messages in a conversation with an 8 px gap. To show an avatar only on the last
 * message, leave an empty `UiMessageAvatar` slot in the preceding messages to maintain alignment.
 */
@Component({
    selector: 'ui-message-group, [uiMessageGroup]',
    template: `
        <ng-content />
    `,
    styles: [``],
    host: {
        'data-slot': 'message-group',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageGroupComponent {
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
        return cn('flex min-w-0 flex-col gap-2', this.className());
    });
}
