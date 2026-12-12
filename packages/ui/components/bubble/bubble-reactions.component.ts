import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { UiBubbleAlign, UiBubbleReactionsSide } from './bubble.types';
import { cn } from '../../utils';

/**
 * Anchors reactions to the top or bottom of a message. The outer container allows overflow and
 * uses logical spacing for RTL. Use native buttons with accessible names for interactive
 * reactions.
 */
@Component({
    selector: 'ui-bubble-reactions, [uiBubbleReactions]',
    template: `
        <ng-content />
    `,
    styles: [``],
    host: {
        'data-slot': 'bubble-reactions',
        '[class]': 'hostClasses()',
        '[attr.data-align]': 'align()',
        '[attr.align]': 'null',
        '[attr.data-side]': 'side()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiBubbleReactionsComponent {
    /**
     * Custom styles follow the base classes so callers can adjust padding and dimensions.
     */
    readonly className = input<string>('', { alias: 'class' });
    /**
     * Vertical edge where reactions appear.
     */
    readonly side = input<UiBubbleReactionsSide>('bottom');

    /**
     * Logical horizontal edge. `end` is the right edge in LTR.
     */
    readonly align = input<UiBubbleAlign>('end');
    /**
     * Merges classes when inputs change and gives explicit application styles precedence.
     */
    protected readonly hostClasses = computed(() => {
        return cn(
            'absolute z-10 flex w-fit shrink-0 items-center justify-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-sm ring-3 ring-card has-[button]:p-0 data-[side=top]:top-0 data-[side=top]:-translate-y-3/4 data-[side=bottom]:bottom-0 data-[side=bottom]:translate-y-3/4 data-[align=start]:start-3 data-[align=end]:end-3',
            this.className(),
        );
    });
}
