import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import { UiScrollAreaComponent } from './scroll-area.component';

/**
 * Fills the intersection of two mounted scrollbars. The corner stays out of the tab order and
 * follows the logical side in RTL.
 */
@Component({
    selector: 'ui-scroll-area-corner',
    template: ``,
    styles: [`
        :host {
            position: absolute;
            display: block;
            pointer-events: none;
        }
    `],
    host: {
        'data-slot': 'scroll-area-corner',
        'aria-hidden': 'true',
        '[attr.data-state]': 'isMounted() ? "visible" : "hidden"',
        '[style.display]': 'isMounted() ? "block" : "none"',
        '[style.width.px]': 'root.getScrollbarSize()',
        '[style.height.px]': 'root.getScrollbarSize()',
        '[style.right.px]': 'root.direction() === "ltr" ? 0 : null',
        '[style.left.px]': 'root.direction() === "rtl" ? 0 : null',
        '[style.bottom.px]': '0',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiScrollAreaCornerComponent {
    /**
     * Root scroll area that owns the shared measurements and scrollbar state.
     */
    protected readonly root = inject(UiScrollAreaComponent);

    /**
     * Keeps this part in the layout even when the content fits.
     */
    readonly forceMount = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Original classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Show the corner only where mounted scrollbars intersect.
     */
    protected readonly isMounted = computed<boolean>(() => {
        return this.root.shouldMountCorner(this.forceMount());
    });

    /**
     * Custom classes extend or override the base styles.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'pointer-events-none',
            this.className(),
        );
    });
}
