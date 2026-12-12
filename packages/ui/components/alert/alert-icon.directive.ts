import { Directive, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Marks the alert icon explicitly.
 *
 * ```html
 * <ui-icon uiAlertIcon [icon]="infoIcon" />
 * ```
 *
 * The icon sits at the inline start in both LTR and RTL layouts. The title and description share a
 * separate column.
 */
@Directive({
    selector: '[uiAlertIcon]',
    host: {
        'data-slot': 'alert-icon',
        '[class]': 'hostClass()',
        'aria-hidden': 'true',
    },
})
export class UiAlertIconDirective {
    /**
     * Classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merged classes for the alert icon.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'inline-flex size-4 shrink-0 items-center justify-center self-start text-current leading-none [&>svg]:size-3.5!',
            this.className(),
        );
    });
}
