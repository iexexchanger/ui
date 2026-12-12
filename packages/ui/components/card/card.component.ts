import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';
import type { UiCardSize } from './card.types';

/**
 * Groups card sections using the Nova theme's layout. `--card-spacing` controls gaps and padding,
 * defaulting to 16 px or 12 px for `sm`. Only a direct footer removes the card's bottom padding.
 * Use the attribute selector to preserve the semantics of an `article`, `section`, or another HTML
 * element.
 */
@Component({
    selector: 'ui-card, [uiCard]',
    template: `<ng-content />`,
    host: {
        'data-slot': 'card',
        '[attr.data-size]': 'size()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardComponent {
    readonly size = input<UiCardSize>('default');
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges the default styles with the caller's classes. Custom utilities come last so they can
     * override the layout.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'group/card flex min-w-0 flex-col gap-(--card-spacing) overflow-hidden rounded-xl',
            'bg-card py-(--card-spacing) text-sm text-card-foreground ring-1 ring-foreground/10',
            this.size() === 'sm' ? '[--card-spacing:0.75rem]' : '[--card-spacing:1rem]',
            'has-[>[data-slot=card-footer]]:pb-0 has-[>img:first-child]:pt-0',
            '[&>img:first-child]:rounded-t-xl [&>img:last-child]:rounded-b-xl',
            this.className(),
        );
    });
}
