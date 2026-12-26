import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Reserves space for loading content. Defaults to a `muted` background, medium rounding, and a
 * two-second opacity pulse. Use `class` to set dimensions, shape, and background. The component
 * creates no timers, observers, or persistent graphics layers. Decorative placeholders stay out of
 * the accessibility tree. Announce loading once on the containing region with `aria-busy` or
 * `role="status"` so screen readers skip individual placeholder rows.
 */
@Component({
    selector: 'ui-skeleton',
    template: '',
    host: {
        'data-slot': 'skeleton',
        'aria-hidden': 'true',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSkeletonComponent {
    /**
     * Sets dimensions, rounding, and styling for this placeholder. Custom classes override the base
     * variants.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Recomputes styles only when input signals change. The default pulse respects system reduced
     * motion preferences.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn(
            'ui-skeleton block max-w-full rounded-md bg-[var(--ui-skeleton-base,var(--muted))] animate-pulse motion-reduce:animate-none',
            this.className(),
        );
    });
}
