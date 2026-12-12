import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Groups the image, title, and description in an empty state.
 *
 * A width limit keeps lines readable. Consistent spacing connects the header elements without
 * extra wrappers.
 */
@Component({
    selector: 'ui-empty-header',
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
        'data-slot': 'empty-header',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiEmptyHeaderComponent {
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
        return cn('flex max-w-sm flex-col items-center gap-2', this.className());
    });
}
