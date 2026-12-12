import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Renders the alert title, including inline links. The parent grid positions it according to
 * whether an icon is present.
 */
@Component({
    selector: 'ui-alert-title',
    template: `
        <ng-content />
    `,
    host: { 'data-slot': 'alert-title', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertTitleComponent {
    /**
     * Customizes this section without shifting the alert or its siblings.
     */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'min-w-0 font-medium [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground',
            this.className(),
        ),
    );
}
