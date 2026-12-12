import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Groups consecutive bubbles. A minimum width of zero lets long messages wrap on narrow
 * screens.
 */
@Component({
    selector: 'ui-bubble-group, [uiBubbleGroup]',
    template: `
        <ng-content />
    `,
    styles: [``],
    host: {
        'data-slot': 'bubble-group',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiBubbleGroupComponent {
    /**
     * Custom styles follow the base classes so callers can adjust padding and dimensions.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges classes when inputs change and gives explicit application styles precedence.
     */
    protected readonly hostClasses = computed(() => {
        return cn('flex min-w-0 flex-col gap-2', this.className());
    });
}
