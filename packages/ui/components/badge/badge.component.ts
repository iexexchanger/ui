import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { badgeVariants } from './badge.variants';
import type { UiBadgeVariant } from './badge.types';

/**
 * Compact label for a status, category, or link.
 *
 * Preserves the host element's semantics. A plain badge has no button role or tab stop. For
 * navigation, use a native link with `uiBadge` so the browser and RouterLink handle keyboard
 * input, URLs, and opening in a new tab.
 *
 * @example
 * ```html
 * <ui-badge variant="secondary">Processing</ui-badge>
 * <a uiBadge href="/updates">Updates</a>
 * <span uiBadge variant="outline">Draft</span>
 * ```
 */
@Component({
    selector: 'ui-badge, [uiBadge]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'badge',
        '[attr.data-variant]': 'variant()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiBadgeComponent {
    /**
     * Additional styling utilities.
     *
     * Custom classes take precedence over conflicting defaults, allowing changes to color,
     * size, and visibility without modifying the component.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Badge color variant. All variants share the same sizing and accessibility states.
     */
    readonly variant = input<UiBadgeVariant>('default');

    /**
     * Recomputes styles only when the variant or input classes change.
     *
     * The factory merges classes once. The component adds no event handlers, DOM observers, or
     * wrappers.
     */
    protected readonly hostClass = computed<string>(() => {
        return badgeVariants({
            variant: this.variant(),
            className: this.className(),
        });
    });
}
