import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

/**
 * Portal settings for nested DrawerContent. CDK handles DOM placement.
 *
 * Stores the target container and closed content retention policy. The wrapper preserves
 * Angular's logical nesting without adding a layout box.
 */
@Component({
    selector: 'ui-drawer-portal',
    template: '<ng-content />',
    host: { 'data-slot': 'drawer-portal', style: 'display: contents' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawerPortalComponent {
    /**
     * CDK places the layer at the body level by default. Callers can provide a custom DOM
     * container.
     */
    readonly container = input<HTMLElement | null>(null);
    /**
     * Keeps closed content in the DOM with interaction disabled.
     */
    readonly keepMounted = input(false, { transform: booleanAttribute });
}
