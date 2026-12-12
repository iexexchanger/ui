import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Groups the drawer title and description.
 *
 * Matches the shared Drawer sizing and spacing. The footer resists shrinking when its sibling
 * scrolls. Caller classes take precedence.
 */
@Component({
    selector: 'ui-drawer-header',
    template: '<ng-content />',
    styleUrl: './drawer-header.component.scss',
    encapsulation: ViewEncapsulation.None,
    host: { 'data-slot': 'drawer-header', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawerHeaderComponent {
    readonly className = input<string>('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('flex shrink-0 flex-col gap-0.5 p-4 pb-0 md:gap-1.5', this.className()),
    );
}
