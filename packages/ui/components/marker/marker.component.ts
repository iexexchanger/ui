import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { UiMarkerVariant } from './marker.types';
import { markerVariants } from './marker.variants';

/**
 * System message, status, or labeled divider in a message feed.
 *
 * Native `a[uiMarker]` and `button[uiMarker]` hosts retain link and button behavior. A plain
 * marker has no interactive role. For progress updates, set `role="status"` explicitly and supply
 * the text in `UiMarkerContent`.
 */
@Component({
    selector: 'ui-marker, [uiMarker]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'marker',
        '[attr.data-variant]': 'variant()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMarkerComponent {
    readonly variant = input<UiMarkerVariant>('default');
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Recomputes styles only when inputs change.
     *
     * The component adds no timers or event handlers. The chosen HTML element and the caller's
     * handler provide interaction.
     */
    protected readonly hostClass = computed<string>(() => {
        return markerVariants({ variant: this.variant(), className: this.className() });
    });
}
