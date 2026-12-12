import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Groups the illustration, explanation, and actions for an empty state.
 *
 * The parent constrains the width. A zero minimum width prevents long content from stretching
 * cards on narrow screens.
 */
@Component({
    selector: 'ui-empty',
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
        'data-slot': 'empty',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiEmptyComponent {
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
            'flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-xl border-dashed p-6 text-center text-balance',
            this.className(),
        );
    });
}
