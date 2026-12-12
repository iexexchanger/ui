import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Uses the theme's secondary text color for the card description. Text keeps its natural line
 * height and wraps within the available column, even beside a header action.
 */
@Component({
    selector: 'ui-card-description, [uiCardDescription]',
    template: `<ng-content />`,
    host: {
        'data-slot': 'card-description',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardDescriptionComponent {
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges the default styles with the caller's classes. Custom utilities come last so they can
     * override the layout.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'block min-w-0 text-sm text-muted-foreground wrap-break-word',
            this.className(),
        );
    });
}
