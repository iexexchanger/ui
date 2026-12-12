import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Chooses a pulsing or static placeholder. The system's reduced motion preference always disables
 * pulsing.
 */
export type UiSkeletonAnimation = 'pulse' | 'none';

/**
 * Resolves the placeholder color from the active theme. Additional tones preserve compatibility
 * with existing screens.
 */
export type UiSkeletonTone = 'default' | 'soft' | 'strong';

/**
 * Retain `--ui-skeleton-base` for the default and soft tones, with `muted` as a fallback. Merged
 * custom backgrounds still take precedence. The contrast tone remains a separate option for more
 * prominent placeholders.
 */
const SKELETON_TONE_CLASSES: Readonly<Record<UiSkeletonTone, string>> = {
    default: 'bg-[var(--ui-skeleton-base,var(--muted))]',
    soft: 'bg-[color-mix(in_oklab,var(--ui-skeleton-base,var(--muted))_50%,transparent)]',
    strong: 'bg-foreground/10',
};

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
     * Controls pulsing without extra state. Use `none` for static layouts or nested indicators.
     */
    readonly animation = input<UiSkeletonAnimation>('pulse');

    /**
     * Sets background intensity in light and dark themes. The default uses the semantic `muted`
     * token directly.
     */
    readonly tone = input<UiSkeletonTone>('default');

    /**
     * Recomputes styles only when input signals change. The default pulse respects system reduced
     * motion preferences.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn(
            'ui-skeleton block rounded-md motion-reduce:animate-none',
            SKELETON_TONE_CLASSES[this.tone()],
            this.animation() === 'pulse' ? 'animate-pulse' : 'animate-none',
            this.className(),
        );
    });
}
