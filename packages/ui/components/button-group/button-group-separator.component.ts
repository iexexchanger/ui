import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

import { cn } from '../../utils';
import type { UiButtonGroupOrientation } from './button-group.types';

/**
 * A 1 px divider. Its orientation describes the line itself, vertical in a row and horizontal in a
 * column. The flex container stretches the other axis without requiring a fixed button height.
 */
@Component({
    selector: 'ui-button-group-separator',
    template: '',
    host: {
        'data-slot': 'button-group-separator',
        '[attr.data-orientation]': 'orientation()',
        '[attr.data-horizontal]': 'orientation() === "horizontal" ? "" : null',
        '[attr.data-vertical]': 'orientation() === "vertical" ? "" : null',
        '[attr.role]': 'decorative() ? "none" : "separator"',
        '[attr.aria-hidden]': 'decorative() ? "true" : null',
        '[attr.aria-orientation]': 'decorative() ? null : orientation()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiButtonGroupSeparatorComponent {
    /**
     * Defaults to a vertical divider for a horizontal action group.
     */
    readonly orientation = input<UiButtonGroupOrientation>('vertical');

    /**
     * Hides a purely decorative divider from the accessibility tree.
     */
    readonly decorative = input(false, { transform: booleanAttribute });

    /**
     * Custom classes for divider color, thickness, and spacing.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Prevents shrinking and leaves a 1 px inset at either end.
     */
    protected readonly hostClass = computed<string>(() =>
        cn(
            'relative block shrink-0 self-stretch bg-input',
            this.orientation() === 'vertical' ? 'my-px h-auto w-px' : 'mx-px h-px w-auto',
            this.className(),
        ),
    );
}
