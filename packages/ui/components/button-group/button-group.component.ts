import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    ViewEncapsulation,
    afterRenderEffect,
    computed,
    inject,
    input,
} from '@angular/core';

import { observeButtonGroupRows } from './button-group.layout';
import { buttonGroupVariants } from './button-group.variants';
import type { UiButtonGroupOrientation } from './button-group.types';

/**
 * Groups actions and fields along shared borders. Preserves native tab order and leaves selection
 * and arrow-key navigation to individual controls. When a horizontal group wraps, only
 * controls sharing a row keep a joined edge.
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

    /**
     * Flex line membership has no CSS selector. Follow the actual layout so translated
     * labels, a resized container and late font loading all restore the correct seams.
     * A vertical group never needs to measure its children.
     */
    constructor() {
        const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
        afterRenderEffect((onCleanup) => {
            if (
                this.orientation() === 'horizontal' &&
                typeof ResizeObserver !== 'undefined' &&
                typeof MutationObserver !== 'undefined' &&
                typeof requestAnimationFrame !== 'undefined'
            ) {
                onCleanup(observeButtonGroupRows(host));
            }
        });
    }
}
