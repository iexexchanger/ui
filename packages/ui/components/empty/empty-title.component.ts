import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Styles the empty-state title.
 *
 * The application sets the heading level by projecting an `h2` or `h3` that fits the page
 * hierarchy.
 */
@Component({
    selector: 'ui-empty-title',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'empty-title',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiEmptyTitleComponent {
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
        return cn('text-sm font-medium tracking-tight', this.className());
    });
}
