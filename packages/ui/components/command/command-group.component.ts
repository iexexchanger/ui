import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
} from '@angular/core';

import { cn, UiIdGenerator } from '../../utils';
import { UiCommandComponent } from './command.component';

/**
 * Groups related commands under an optional heading. Hides the group when no items match.
 */
@Component({
    selector: 'ui-command-group',
    template: `
        @if (heading()) {
            <div
                data-slot="command-group-heading"
                class="px-2 py-1.5 text-xs font-medium text-muted-foreground"
            >
                {{ heading() }}
            </div>
        }

        <div data-slot="command-group-items">
            <ng-content />
        </div>
    `,
    styles: [`
        :host {
            display: block;
        }
    `],
    host: {
        'data-slot': 'command-group',
        '[style.display]': 'command.hasVisibleItemsInGroup(groupId()) ? null : "none"',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCommandGroupComponent {

    /**
     * Parent command palette that tracks visible results in this group.
     */
    protected readonly command = inject(UiCommandComponent);

    /**
     * Group heading.
     */
    readonly heading = input<string | null>(null);

    /**
     * Caller-supplied group ID.
     */
    readonly id = input<string | null>(null);

    /**
     * Stable group ID used when the caller omits one.
     */
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-command-group-');

    /**
     * Original classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved group classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'overflow-hidden p-1 text-foreground',
            this.className(),
        );
    });

    /**
     * Returns the group ID.
     */
    public getGroupId(): string {
        return this.id() ?? this.fallbackId;
    }

    /**
     * Exposes the current signal value to the template.
     */
    protected groupId(): string {
        return this.getGroupId();
    }
}
