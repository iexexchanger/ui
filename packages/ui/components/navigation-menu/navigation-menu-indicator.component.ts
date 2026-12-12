import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { cn } from '../../utils';
import { UiNavigationMenuComponent } from './navigation-menu.component';

/**
 * Marks the active trigger below a horizontal row or along the inline start of a column. Vertical
 * indicators inherit the document direction, including RTL.
 */
@Component({
    selector: 'ui-navigation-menu-indicator',
    template: `
        <div
            aria-hidden="true"
            [class]="indicatorClass()"
            [style.opacity]="root.indicatorVisible() ? 1 : 0"
            [style.left.px]="root.orientation() === 'vertical' ? null : root.indicatorLeft()"
            [style.inset-inline-start.px]="root.orientation() === 'vertical' ? 0 : null"
            [style.top.px]="root.orientation() === 'vertical' ? root.indicatorTop() : null"
            [style.bottom]="root.orientation() === 'vertical' ? 'auto' : '0'"
            [style.width.px]="root.orientation() === 'vertical' ? 2 : root.indicatorWidth()"
            [style.height.px]="root.orientation() === 'vertical' ? root.indicatorHeight() : 2"
        ></div>
    `,
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    host: {
        'data-slot': 'navigation-menu-indicator',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiNavigationMenuIndicatorComponent {
    /**
     * Menu that supplies the active trigger's local size and position.
     */
    protected readonly root = inject(UiNavigationMenuComponent);

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Styles the indicator without intercepting pointer input and respects reduced motion.
     */
    protected readonly indicatorClass = computed<string>(() => {
        return cn(
            'pointer-events-none absolute z-40 rounded-full bg-primary transition-[left,top,width,height,opacity] duration-200 ease-out motion-reduce:transition-none',
            this.className(),
        );
    });
}
