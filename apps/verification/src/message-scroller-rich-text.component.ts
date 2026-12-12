import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiMessageScrollerProviderComponent,
    UiMessageScrollerComponent,
    UiMessageScrollerViewportComponent,
    UiMessageScrollerContentComponent,
    UiMessageScrollerItemComponent,
    injectUiMessageScrollerVisibility,
} from '@ui/components/message-scroller';

/**
 * One stable DOM row in the browser workload’s message history.
 */
interface RichTextHistoryMessage {
    readonly id: string;
    readonly text: string;
}

/**
 * Exposes the controller’s visibility state so the test can verify that it tracks reordered
 * Angular nodes.
 */
@Component({
    selector: 'verification-rich-text-visibility',
    template: `
        <output data-testid="rich-text-visible-ids">
            {{ visibility().visibleMessageIds.join(',') }}
        </output>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class RichTextVisibilityComponent {
    readonly visibility = injectUiMessageScrollerVisibility();
}

/**
 * Isolates rich-text streaming and row ordering under load. Inserts mutate a nested childList
 * under the same messageId. Prepend and reverse change the rows themselves. The fixture uses only
 * public controller APIs.
 */
@Component({
    selector: 'verification-message-scroller-rich-text',
    imports: [
        UiMessageScrollerProviderComponent,
        UiMessageScrollerComponent,
        UiMessageScrollerViewportComponent,
        UiMessageScrollerContentComponent,
        UiMessageScrollerItemComponent,
        RichTextVisibilityComponent,
    ],
    template: `
        <main class="verification-stack">
            <h1>Message Scroller: rich-text streaming</h1>
            <div class="verification-row">
                <button type="button" (click)="mount(1000)">Показать 1000 сообщений</button>
                <button type="button" (click)="mount(5000)">Показать 5000 сообщений</button>
                <button type="button" (click)="remove()">Удалить историю</button>
            </div>
            <ui-message-scroller-provider
                #conversation="uiMessageScroller"
                autoScroll
                [scrollPreviousItemPeek]="0"
            >
                @if (mounted()) {
                    <div class="verification-row">
                        <button id="rich-text-append-head" type="button" (click)="appendHead()">
                            Добавить rich-text над историей
                        </button>
                        <button id="rich-text-append-tail" type="button" (click)="appendTail()">
                            Добавить rich-text в ответ
                        </button>
                        <button id="rich-text-prepend" type="button" (click)="prepend()">
                            Добавить 100 старых сообщений
                        </button>
                        <button id="rich-text-reverse" type="button" (click)="reverse()">
                            Развернуть историю
                        </button>
                        <button
                            id="rich-text-start"
                            type="button"
                            (click)="conversation.scrollToStart({ behavior: 'instant' })"
                        >
                            К началу истории
                        </button>
                        <button
                            id="rich-text-end"
                            type="button"
                            (click)="conversation.scrollToEnd({ behavior: 'instant' })"
                        >
                            К ответу
                        </button>
                    </div>
                    <ui-message-scroller
                        style="height: 400px; max-width: 640px; border: 1px solid var(--border)"
                    >
                        <ui-message-scroller-viewport aria-label="Rich-text история">
                            <ui-message-scroller-content style="gap: 12px; padding: 16px">
                                @for (message of messages(); track message.id) {
                                    <ui-message-scroller-item [messageId]="message.id">
                                        <p style="margin: 0; min-height: 80px">
                                            {{ message.text }}
                                        </p>
                                        @if (message.id === 'history-0') {
                                            <div data-testid="rich-text-head">
                                                @for (fragment of headFragments(); track fragment) {
                                                    <p style="margin: 0; min-height: 48px">
                                                        <strong>Фрагмент {{ fragment }}</strong>
                                                        <code>rich-text</code>
                                                    </p>
                                                }
                                            </div>
                                        }
                                    </ui-message-scroller-item>
                                }
                                <ui-message-scroller-item messageId="stream">
                                    <div data-testid="rich-text-tail">
                                        <p style="margin: 0; min-height: 80px">Потоковый ответ</p>
                                        @for (fragment of tailFragments(); track fragment) {
                                            <p style="margin: 0; min-height: 48px">
                                                <strong>Фрагмент {{ fragment }}</strong>
                                                <code>rich-text</code>
                                            </p>
                                        }
                                    </div>
                                </ui-message-scroller-item>
                            </ui-message-scroller-content>
                        </ui-message-scroller-viewport>
                    </ui-message-scroller>
                    <verification-rich-text-visibility />
                }
            </ui-message-scroller-provider>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageScrollerRichTextComponent {
    readonly mounted = signal(false);
    readonly messages = signal<readonly RichTextHistoryMessage[]>([]);
    readonly headFragments = signal<readonly number[]>([]);
    readonly tailFragments = signal<readonly number[]>([]);
    private olderCount = 0;

    /**
     * Creates the requested number of rows with stable IDs and an empty reply.
     *
     * @param count The number of history rows, excluding the streaming reply.
     */
    mount(count: 1000 | 5000): void {
        this.olderCount = 0;
        this.headFragments.set([]);
        this.tailFragments.set([]);
        this.messages.set(
            Array.from({ length: count }, (_, index) => ({
                id: `history-${index}`,
                text: `Сообщение ${index}`,
            })),
        );
        this.mounted.set(true);
    }

    /**
     * Expands the original first row to check that the reading position stays fixed.
     */
    appendHead(): void {
        this.headFragments.update((fragments) => [...fragments, fragments.length + 1]);
    }

    /**
     * Appends nested elements to the existing reply without replacing its row.
     */
    appendTail(): void {
        this.tailFragments.update((fragments) => [...fragments, fragments.length + 1]);
    }

    /**
     * Prepends older messages with unique IDs to the existing history.
     */
    prepend(): void {
        const start = this.olderCount;
        this.olderCount += 100;
        const older = Array.from({ length: 100 }, (_, index) => ({
            id: `older-${start + index}`,
            text: `Старое сообщение ${start + index}`,
        }));
        this.messages.update((messages) => [...older, ...messages]);
    }

    /**
     * Uses stable tracking keys to reorder DOM rows without registering them again.
     */
    reverse(): void {
        this.messages.update((messages) => [...messages].reverse());
    }

    /**
     * Unmounts Viewport and Content while keeping the Provider alive to test remounting.
     */
    remove(): void {
        this.mounted.set(false);
        this.messages.set([]);
        this.headFragments.set([]);
        this.tailFragments.set([]);
    }
}
