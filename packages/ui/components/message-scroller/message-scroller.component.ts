import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';
import { UiMessageScrollerController } from './message-scroller-controller.service';
import { cn } from '../../utils';

/**
 * Bounds the conversation and positions floating navigation buttons. Only the Viewport scrolls.
 * `min-h-0` lets the layout shrink without adding a second page scrollbar.
 */
@Component({
    selector: 'ui-message-scroller, [uiMessageScroller]',
    template: `
        <ng-content />
    `,
    styles: [``],
    host: {
        'data-slot': 'message-scroller',
        '[class]': 'hostClasses()',
        '[attr.data-pending-scroll]': 'controller.pendingScroll() ? "" : null',
        '[attr.data-scrollable]': 'controller.scrollableAttribute()',
        '[attr.data-autoscrolling]': 'controller.autoscrolling() ? "" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageScrollerComponent {
    /**
     * Applies custom classes after the defaults so callers can override spacing and sizing.
     */
    readonly className = input<string>('', { alias: 'class' });
    /**
     * Exposes edge availability without subscribing the frame to individual messages.
     */
    protected readonly controller = inject(UiMessageScrollerController);
    /**
     * Recomputes classes when inputs change and resolves utility conflicts in favor of the
     * application's explicit styles.
     */
    protected readonly hostClasses = computed(() => {
        return cn(
            'group/message-scroller relative flex size-full min-h-0 min-w-0 flex-col overflow-hidden',
            this.className(),
        );
    });
}
