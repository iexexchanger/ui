import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Adds a footer with a divider, a muted background, and shared padding. Utility classes control
 * action direction, wrapping, and spacing. The card drops its bottom padding so the footer sits
 * flush with the edge.
 */
@Component({
    selector: 'ui-card-footer, [uiCardFooter]',
    template: `<ng-content />`,
    host: {
        'data-slot': 'card-footer',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardFooterComponent {
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges the default styles with the caller's classes. Custom utilities come last so they can
     * override the layout.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex min-w-0 items-center rounded-b-xl border-t bg-muted/50 p-(--card-spacing)',
            this.className(),
        );
    });
}
