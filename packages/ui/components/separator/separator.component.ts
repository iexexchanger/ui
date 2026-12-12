import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';
import { cn } from '../../utils';
import type { UiSeparatorOrientation } from './separator.types';

/**
 * Separates adjacent regions horizontally or vertically.
 *
 * Assistive technologies recognize the semantic separator by default. Set `decorative` for a
 * purely visual rule. A vertical separator stretches along the cross axis of a flex container
 * without a fixed parent height or JavaScript measurements.
 */
@Component({
    selector: 'ui-separator, [uiSeparator]',
    template: '',
    host: {
        'data-slot': 'separator',
        '[attr.data-orientation]': 'orientation()',
        '[attr.data-horizontal]': 'orientation() === "horizontal" ? "" : null',
        '[attr.data-vertical]': 'orientation() === "vertical" ? "" : null',
        '[attr.role]': 'decorative() ? "presentation" : "separator"',
        '[attr.aria-orientation]': 'decorative() ? null : orientation()',
        '[attr.aria-hidden]': 'decorative() ? "true" : null',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSeparatorComponent {
    /**
     * Custom classes can set length, color, and margins. The component preserves spacing
     * supplied through `class` or a parent's `space-y` and `space-x` utilities. Native `hr`
     * uses Tailwind's browser style reset and matches the thickness of `ui-separator`.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Orientation determines which dimension is one pixel thick and sets the ARIA orientation.
     */
    readonly orientation = input<UiSeparatorOrientation>('horizontal');

    /**
     * Hides a decorative line from screen readers, including the native `hr` role. Accepts an
     * HTML string attribute or a boolean binding.
     */
    readonly decorative = input(false, { transform: booleanAttribute });

    /**
     * A horizontal line spans the container width and a vertical line spans its height.
     * `self-stretch` also works inside an `items-center` parent without a percentage height.
     */
    protected readonly hostClasses = computed(() => {
        return cn(
            'block shrink-0 border-0 bg-border',
            this.orientation() === 'vertical' ? 'w-px self-stretch' : 'h-px w-full',
            this.className(),
        );
    });
}
