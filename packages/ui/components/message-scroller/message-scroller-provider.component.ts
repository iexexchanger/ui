import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    effect,
    inject,
    input,
    numberAttribute,
} from '@angular/core';
import { UiMessageScrollerController } from './message-scroller-controller.service';
import type {
    UiMessageScrollerDefaultScrollPosition,
    UiMessageScrollerScrollOptions,
} from './message-scroller.types';

/**
 * Provides an independent context for one conversation and its external controls. `display:
 * contents` avoids an intermediate scroll container or height constraint. Access commands through
 * `exportAs` or the injection helper.
 */
@Component({
    selector: 'ui-message-scroller-provider, [uiMessageScrollerProvider]',
    exportAs: 'uiMessageScroller',
    providers: [UiMessageScrollerController],
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageScrollerProviderComponent {
    private readonly controller = inject(UiMessageScrollerController);

    /**
     * Opts into following the last message as it grows. Scrolling up to read earlier text pauses
     * following until the reader returns to the end.
     */
    readonly autoScroll = input(false, { transform: booleanAttribute });

    /**
     * Initial position when messages first appear. An empty state does not consume it.
     */
    readonly defaultScrollPosition = input<UiMessageScrollerDefaultScrollPosition>('end');

    /**
     * Edge tolerance that keeps buttons hidden for negligible fractional overflow.
     */
    readonly scrollEdgeThreshold = input(8, { transform: numberAttribute });

    /**
     * Height in pixels of the previous row left visible above a new exchange.
     */
    readonly scrollPreviousItemPeek = input(64, { transform: numberAttribute });

    /**
     * Extra space at the reading line, for example below a sticky toolbar.
     */
    readonly scrollMargin = input(0, { transform: numberAttribute });

    /**
     * Lets external buttons subscribe only to available scroll directions.
     */
    readonly scrollable = this.controller.scrollable;

    /**
     * Forwards the latest inputs without recreating subscriptions. The controller defers
     * measurements to a browser frame.
     */
    constructor() {
        effect(() => {
            this.controller.configure({
                autoScroll: this.autoScroll(),
                defaultScrollPosition: this.defaultScrollPosition(),
                scrollEdgeThreshold: this.scrollEdgeThreshold(),
                scrollPreviousItemPeek: this.scrollPreviousItemPeek(),
                scrollMargin: this.scrollMargin(),
            });
        });
    }

    /**
     * Scrolls to the beginning of history using the requested behavior.
     */
    scrollToStart(options?: Pick<UiMessageScrollerScrollOptions, 'behavior'>): boolean {
        return this.controller.scrollToStart(options);
    }

    /**
     * Scrolls to the end and resumes following when `autoScroll` is enabled.
     */
    scrollToEnd(options?: Pick<UiMessageScrollerScrollOptions, 'behavior'>): boolean {
        return this.controller.scrollToEnd(options);
    }

    /**
     * Finds a message by stable ID and brings it into the reading area.
     */
    scrollToMessage(messageId: string, options?: UiMessageScrollerScrollOptions): boolean {
        return this.controller.scrollToMessage(messageId, options);
    }
}
