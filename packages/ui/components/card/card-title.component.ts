import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';

import { cn } from '../../utils';
import { UiCardComponent } from './card.component';

/**
 * Sizes the title to the nearest card at 16 px by default or 14 px for `sm`. A small outer card
 * cannot shrink a nested standard title. Apply `uiCardTitle` to an `h2` or `h3` for a semantic
 * heading.
 */
@Component({
    selector: 'ui-card-title, [uiCardTitle]',
    template: `<ng-content />`,
    host: {
        'data-slot': 'card-title',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardTitleComponent {
    private readonly card = inject(UiCardComponent, { optional: true });
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges the default styles with the caller's classes. Custom utilities come last so they can
     * override the layout.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'block min-w-0 font-medium leading-snug wrap-break-word',
            this.card?.size() === 'sm' ? 'text-sm' : 'text-base',
            this.className(),
        );
    });
}
