import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Independently scrollable region inside a drawer.
 *
 * Fills the space between header and footer. Native scrolling takes precedence until the
 * content reaches its boundary and the drawer can move.
 */
@Component({
    selector: 'ui-drawer-scrollable',
    template: '<ng-content />',
    exportAs: 'uiDrawerScrollable',
    host: { 'data-slot': 'drawer-scrollable', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawerScrollableComponent {
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    readonly className = input<string>('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('block min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-4', this.className()),
    );

    /**
     * Resets both scroll axes to the origin without animation. Call through the
     * `uiDrawerScrollable` export after changing content.
     */
    scrollToTop(): void {
        this.element.scrollTo({ top: 0, left: 0 });
    }
}
