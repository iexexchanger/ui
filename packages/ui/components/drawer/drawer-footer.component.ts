import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Places actions at the bottom of the content.
 *
 * Matches the shared Drawer sizing and spacing. The footer resists shrinking when its sibling
 * scrolls. Caller classes take precedence.
 */
@Component({
    selector: 'ui-drawer-footer',
    template: '<ng-content />',
    styleUrl: './drawer-footer.component.scss',
    encapsulation: ViewEncapsulation.None,
    host: { 'data-slot': 'drawer-footer', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawerFooterComponent {
    readonly className = input<string>('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('mt-auto flex shrink-0 flex-col gap-2 p-4 pt-0', this.className()),
    );
}
