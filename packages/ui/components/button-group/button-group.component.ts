import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from '@angular/core';

import { buttonGroupVariants } from './button-group.variants';
import type { UiButtonGroupOrientation } from './button-group.types';

/**
 * Groups actions and fields along shared borders. Preserves native tab order and leaves selection
 * and arrow-key navigation to individual controls.
 */
@Component({
    selector: 'ui-button-group, [uiButtonGroup]',
    template: `
        <ng-content />
    `,
    styleUrl: './button-group.component.scss',
    // Projected content and Select or Popover wrappers need shared selectors.
    // Scope each selector to the group class and its direct children.
    encapsulation: ViewEncapsulation.None,
    host: {
        'data-slot': 'button-group',
        role: 'group',
        '[attr.data-orientation]': 'orientation()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiButtonGroupComponent {
    /**
     * Direction in which controls join. Vertical groups retain the width of their content.
     */
    readonly orientation = input<UiButtonGroupOrientation>('horizontal');

    /**
     * Classes for width, spacing, and group-wide style overrides.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Recomputes only when the orientation or caller-supplied classes change.
     */
    protected readonly hostClass = computed<string>(() =>
        buttonGroupVariants({
            orientation: this.orientation(),
            className: this.className(),
        }),
    );
}
