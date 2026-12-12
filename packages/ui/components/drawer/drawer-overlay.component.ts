import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Translucent drawer backdrop whose opacity follows the dismissal gesture.
 *
 * The backdrop loads its styles when the portal creates it. The portal owner controls
 * visibility. The backdrop stays out of the accessibility tree.
 */
@Component({
    selector: 'ui-drawer-overlay, [uiDrawerOverlay]',
    template: '',
    styleUrl: './drawer-overlay.component.scss',
    encapsulation: ViewEncapsulation.None,
    host: { 'data-slot': 'drawer-overlay', 'aria-hidden': 'true', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawerOverlayComponent {
    /**
     * Customizes backdrop color, blur, and minimum opacity.
     */
    readonly className = input<string>('', { alias: 'class' });
    /**
     * Base geometry stays in the component layer so utility classes can override it.
     */
    protected readonly hostClass = computed(() => cn('ui-drawer-overlay', this.className()));
}
