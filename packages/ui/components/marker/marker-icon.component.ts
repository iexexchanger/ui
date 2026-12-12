import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Decorative icon slot for a system message.
 *
 * At the default 14 px text size, the slot is 16 px wide and denser Font Awesome artwork uses 12
 * px. Both scale with the parent font. Screen readers skip the slot because adjacent text conveys
 * its meaning. Give the Marker itself an accessible name when there is no text.
 */
@Component({
    selector: 'ui-marker-icon, [uiMarkerIcon]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'marker-icon',
        'aria-hidden': 'true',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMarkerIconComponent {
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Centers the SVG without adding a wrapper.
     *
     * Explicit size classes on the SVG take precedence. Font Awesome styles apply only to the
     * immediate wrapper, leaving nested controls untouched.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'inline-flex size-[1.142857em] shrink-0 items-center justify-center',
            '[&>svg:not([class*=size-])]:size-full [&>ui-icon>svg:not([class*=size-])]:size-full',
            '[&>ui-icon]:inline-flex [&>ui-icon]:size-full [&>ui-icon]:items-center [&>ui-icon]:justify-center',
            '[&>ui-icon>svg[data-provider=fontawesome]:not([class*=size-])]:size-3/4!',
            this.className(),
        );
    });
}
