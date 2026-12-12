import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { UiBubbleAlign, UiBubbleVariant } from './bubble.types';
import { bubbleVariants } from './bubble.variants';

/**
 * Controls bubble color, width, and alignment.
 *
 * Content and reactions remain separate so buttons, links, and attachments retain native
 * behavior without an extra interactive wrapper.
 */
@Component({
    selector: 'ui-bubble, [uiBubble]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'bubble',
        '[attr.data-variant]': 'variant()',
        '[attr.data-align]': 'align()',
        '[attr.align]': 'null',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiBubbleComponent {
    /**
     * Defaults to the theme's primary color. Use `secondary` or `outline` for incoming
     * messages.
     */
    readonly variant = input<UiBubbleVariant>('default');

    /**
     * The logical edge also applies to Bubble outside a Message.
     */
    readonly align = input<UiBubbleAlign>('start');

    /**
     * Application classes can override the width limit and other dimensions.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Recomputes styles only when their inputs change.
     */
    protected readonly hostClasses = computed(() => {
        return bubbleVariants({ variant: this.variant(), className: this.className() });
    });
}
