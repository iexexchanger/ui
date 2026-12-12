import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Noninteractive drag handle. The surrounding drawer determines its axis and side.
 *
 * Marks the drag target without adding a Tab stop. The close button and Escape provide
 * accessible alternatives to swiping.
 */
@Component({
    selector: 'ui-drawer-swipe-handle, [uiDrawerSwipeHandle]',
    template: '',
    styleUrl: './drawer-swipe-handle.component.scss',
    encapsulation: ViewEncapsulation.None,
    host: { 'data-slot': 'drawer-swipe-handle', 'aria-hidden': 'true', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawerSwipeHandleComponent {
    /**
     * Overrides handle thickness, length, and appearance.
     */
    readonly className = input<string>('', { alias: 'class' });
    /**
     * Classes work on all four sides without measurements.
     */
    protected readonly hostClass = computed(() => cn('ui-drawer-swipe-handle', this.className()));
}
