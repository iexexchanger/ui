import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Holds actions, search, and other empty-state content.
 *
 * Fills the available width up to its maximum. Use `flex-wrap` to wrap button groups.
 */
@Component({
    selector: 'ui-empty-content',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: flex;
            }
        `,
    ],
    host: {
        'data-slot': 'empty-content',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiEmptyContentComponent {
    /**
     * Additional classes apply last so the application can customize one empty state without
     * overriding shared library styles.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Recomputes only when the input changes. `cn` resolves utility conflicts in favor of
     * application styles.
     */
    protected readonly hostClass = computed(() => {
        return cn(
            'flex w-full max-w-sm min-w-0 flex-col items-center gap-2.5 text-sm text-balance',
            this.className(),
        );
    });
}
