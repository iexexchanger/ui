import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Adds horizontal padding to the card body using the inherited `--card-spacing`. Negative margins
 * let a table or image extend to the edges without a separate variant.
 */
@Component({
    selector: 'ui-card-content, [uiCardContent]',
    template: `<ng-content />`,
    host: {
        'data-slot': 'card-content',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardContentComponent {
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges the default styles with the caller's classes. Custom utilities come last so they can
     * override the layout.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'block min-w-0 px-(--card-spacing)',
            this.className(),
        );
    });
}
