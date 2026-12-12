import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';
import type { UiEmptyMediaVariant } from './empty.types';

/**
 * Displays an icon, avatar, or illustration in an empty state.
 *
 * The `icon` variant centers a 16 px icon in a rounded 32 px square. The `default` variant
 * preserves the image's intrinsic dimensions. Sizing classes apply to the host, avoiding an extra
 * wrapper.
 */
@Component({
    selector: 'ui-empty-media',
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
        'data-slot': 'empty-icon',
        '[attr.data-variant]': 'variant()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiEmptyMediaComponent {
    /**
     * Adds a background for icons and leaves other media unstyled.
     */
    readonly variant = input<UiEmptyMediaVariant>('default');

    /**
     * Custom classes apply directly to the media container.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Centers SVG and `ui-icon` elements independently of text line height. Explicit `size-*`
     * utilities on custom icons take precedence.
     */
    protected readonly hostClass = computed(() => {
        return cn(
            'mb-2 flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0',
            '[&_ui-icon]:inline-flex [&_ui-icon]:items-center [&_ui-icon]:justify-center [&_ui-icon]:leading-none',
            this.variant() === 'icon'
                ? 'size-8 rounded-lg bg-muted text-foreground [&_svg:not([class*=size-])]:size-4!'
                : 'bg-transparent',
            this.className(),
        );
    });
}
