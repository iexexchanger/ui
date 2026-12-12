import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Holds the alert actions. The parent reserves a grid column for them and moves them below the text
 * on narrow screens.
 */
@Component({
    selector: 'ui-alert-action',
    template: `
        <ng-content />
    `,
    host: { 'data-slot': 'alert-action', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertActionComponent {
    /**
     * Customizes this section without shifting the alert or its siblings.
     */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'flex min-w-0 flex-wrap items-start justify-self-end gap-2 self-start max-[480px]:justify-self-start',
            this.className(),
        ),
    );
}
