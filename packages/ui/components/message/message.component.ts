import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { UiMessageAlign } from './message.types';
import { cn } from '../../utils';

/**
 * Groups an avatar, header, message, and actions.
 *
 * Shared CSS Grid rows align the avatar with the bottom of the body. The grid accounts for headers
 * and wrapping actions without DOM measurements or a fixed avatar offset.
 */
@Component({
    selector: 'ui-message, [uiMessage]',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                grid-template-columns: minmax(0, 1fr);
                grid-template-rows: auto auto auto;
                --ui-message-content-column: 1;
                --ui-message-avatar-column: 1;
            }
            :host:has(> [data-slot='message-avatar']) {
                grid-template-columns: auto minmax(0, 1fr);
                column-gap: 0.5rem;
                --ui-message-content-column: 2;
            }
            :host[data-align='end']:has(> [data-slot='message-avatar']) {
                grid-template-columns: minmax(0, 1fr) auto;
                --ui-message-content-column: 1;
                --ui-message-avatar-column: 2;
            }
        `,
    ],
    host: {
        'data-slot': 'message',
        '[class]': 'hostClasses()',
        '[attr.data-align]': 'align()',
        '[attr.align]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageComponent {
    /**
     * Additional styles follow the base classes so individual instances can override spacing and
     * size.
     */
    readonly className = input<string>('', { alias: 'class' });
    /**
     * Outgoing messages move the avatar to the opposite side. `start` and `end` follow the writing
     * direction without JavaScript. Remove the native `align` attribute to avoid changing text
     * alignment. Only `data-align` controls message placement.
     */
    readonly align = input<UiMessageAlign>('start');
    /**
     * Recomputes classes when inputs change and resolves utility conflicts in favor of explicit
     * application styles.
     */
    protected readonly hostClasses = computed(() => {
        return cn('group/message relative grid w-full min-w-0 text-sm', this.className());
    });
}
