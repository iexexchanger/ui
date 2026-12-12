import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    DestroyRef,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    inject,
} from '@angular/core';
import { UiMessageScrollerController } from './message-scroller-controller.service';
import { cn } from '../../utils';

/**
 * Registers a history row and its stable ID. `content-visibility` reduces offscreen rendering while
 * retaining the full DOM for search and assistive technology. Override `contain-intrinsic-size`
 * when row heights vary widely.
 */
@Component({
    selector: 'ui-message-scroller-item, [uiMessageScrollerItem]',
    template: `
        <ng-content />
    `,
    styles: [``],
    host: {
        'data-slot': 'message-scroller-item',
        '[class]': 'hostClasses()',
        '[attr.data-message-id]': 'messageId()',
        '[attr.data-scroll-anchor]': 'scrollAnchor() ? "true" : "false"',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageScrollerItemComponent {
    /**
     * Applies custom classes after the defaults so callers can override spacing and sizing.
     */
    readonly className = input<string>('', { alias: 'class' });
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly controller = inject(UiMessageScrollerController);

    /**
     * Stable ID for navigation and visibility tracking. Keep IDs unique when loading older
     * messages.
     */
    readonly messageId = input<string | null>(null);

    /**
     * Marks a new exchange to anchor at the reading line. Replies and streamed fragments of the
     * current response should not create another anchor.
     */
    readonly scrollAnchor = input(false, { transform: booleanAttribute });

    /**
     * Tracks only the ID and anchor flag, independent of text updates. Removing the row stops size
     * observation.
     */
    constructor() {
        afterRenderEffect(() => {
            this.controller.registerItem(this.element, {
                messageId: this.messageId(),
                scrollAnchor: this.scrollAnchor(),
            });
        });
        inject(DestroyRef).onDestroy(() => this.controller.unregisterItem(this.element));
    }
    /**
     * Recomputes classes when inputs change and resolves utility conflicts in favor of the
     * application's explicit styles.
     */
    protected readonly hostClasses = computed(() => {
        return cn(
            'block min-w-0 shrink-0 [contain-intrinsic-size:auto_10rem] [content-visibility:auto]',
            this.className(),
        );
    });
}
