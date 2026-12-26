import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    computed,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { ArrowUp, RotateCw, Square } from '@lucide/icons';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectValue } from '@ui/components/select';
import { UiButtonComponent } from '@ui/components/button';
import { UiBubbleComponent, UiBubbleContentComponent } from '@ui/components/bubble';
import {
    UiInputGroupComponent,
    UiInputGroupAddonComponent,
    UiInputGroupButtonDirective,
    UiInputGroupTextareaDirective,
} from '@ui/components/input-group';
import {
    UiMessageComponent,
    UiMessageContentComponent,
    UiMessageHeaderComponent,
    UiMessageFooterComponent,
} from '@ui/components/message';
import {
    UiMessageScrollerProviderComponent,
    UiMessageScrollerComponent,
    UiMessageScrollerViewportComponent,
    UiMessageScrollerContentComponent,
    UiMessageScrollerItemComponent,
    UiMessageScrollerButtonComponent,
    type UiMessageScrollerDefaultScrollPosition,
} from '@ui/components/message-scroller';
import { MessageScrollerStatusComponent } from './message-scroller-status.component';

/**
 * Local conversation entry with an ID that stays stable as history loads and text grows.
 */
interface ConversationMessage {
    readonly id: string;
    readonly author: 'user' | 'alex';
    readonly text: string;
    readonly time: string;
}

/**
 * Demonstrates a conversation with a separate header, history, and multiline composer.
 *
 * Additional controls exercise following a reply, loading history, and jumping to messages. All
 * data stays local. Stopping a reply, resetting the conversation, or leaving the page cancels
 * the only timer. The position selector changes the entry point used for a new conversation.
 */
@Component({
    selector: 'iex-message-scroller-examples',
    imports: [
        UiIconComponent,
        UiButtonComponent,
        UiLabelDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiBubbleComponent,
        UiBubbleContentComponent,
        UiInputGroupComponent,
        UiInputGroupAddonComponent,
        UiInputGroupButtonDirective,
        UiInputGroupTextareaDirective,
        UiMessageComponent,
        UiMessageContentComponent,
        UiMessageHeaderComponent,
        UiMessageFooterComponent,
        UiMessageScrollerProviderComponent,
        UiMessageScrollerComponent,
        UiMessageScrollerViewportComponent,
        UiMessageScrollerContentComponent,
        UiMessageScrollerItemComponent,
        UiMessageScrollerButtonComponent,
        MessageScrollerStatusComponent,
    ],
    host: { class: 'block min-w-0 w-full' },
    template: `
        <div
            class="space-y-6 text-foreground"
            [class.dark]="dark()"
            [dir]="rtl() ? 'rtl' : 'ltr'"
            data-example="message-scroller-showcase"
        >
            <ui-message-scroller-provider
                #scroller="uiMessageScroller"
                [autoScroll]="autoScroll()"
                [defaultScrollPosition]="initialPosition()"
            >
                <div
                    class="mx-auto flex h-[36rem] w-full max-w-xl min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground"
                >
                    <header
                        class="flex shrink-0 items-center gap-4 border-b border-border px-4 py-4 sm:px-5"
                    >
                        <div class="min-w-0 flex-1 space-y-1">
                            <h3 class="text-sm font-semibold">Conversation with Alex</h3>
                            <p class="text-xs text-muted-foreground">Preparing a new release</p>
                        </div>
                        <button
                            uiButton
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Reset conversation"
                            (click)="resetConversation()"
                        >
                            <ui-icon [icon]="icons.reset" aria-hidden="true" />
                        </button>
                    </header>
                    <ui-message-scroller class="flex-1" data-example="message-scroller-live">
                        <ui-message-scroller-viewport aria-label="Project conversation">
                            <ui-message-scroller-content
                                class="gap-6 p-4 sm:p-5"
                                aria-label="Team messages"
                                [attr.aria-busy]="streaming()"
                            >
                                @if (messages().length === 0) {
                                    <div
                                        class="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center"
                                    >
                                        <p class="text-sm font-medium">Start a new conversation</p>
                                        <p
                                            class="max-w-64 text-sm leading-relaxed text-muted-foreground"
                                        >
                                            Ask a question below to see a reply appear gradually.
                                        </p>
                                    </div>
                                }
                                @for (message of messages(); track message.id) {
                                    <ui-message-scroller-item
                                        [messageId]="message.id"
                                        [scrollAnchor]="message.author === 'user'"
                                    >
                                        <ui-message
                                            [align]="message.author === 'user' ? 'end' : 'start'"
                                        >
                                            <ui-message-content>
                                                <ui-message-header>
                                                    {{ message.author === 'user' ? 'You' : 'Alex' }}
                                                </ui-message-header>
                                                <ui-bubble
                                                    [variant]="
                                                        message.author === 'user'
                                                            ? 'secondary'
                                                            : 'ghost'
                                                    "
                                                >
                                                    <ui-bubble-content class="whitespace-pre-line">
                                                        {{ message.text || 'Preparing a reply…' }}
                                                    </ui-bubble-content>
                                                </ui-bubble>
                                                <ui-message-footer>
                                                    <time>{{ message.time }}</time>
                                                </ui-message-footer>
                                            </ui-message-content>
                                        </ui-message>
                                    </ui-message-scroller-item>
                                }
                            </ui-message-scroller-content>
                        </ui-message-scroller-viewport>
                        <button uiMessageScrollerButton></button>
                    </ui-message-scroller>
                    <footer class="shrink-0 border-t border-border p-4 sm:p-5">
                        <form (submit)="submitMessage($event)">
                            <ui-input-group>
                                <textarea
                                    #messageInput
                                    uiInputGroupTextarea
                                    rows="2"
                                    class="max-h-28"
                                    aria-label="Message to Alex"
                                    aria-describedby="message-composer-hint"
                                    placeholder="Write a message…"
                                    [value]="draft()"
                                    (input)="updateDraft($event)"
                                    (keydown)="onComposerKeydown($event)"
                                ></textarea>
                                <ui-input-group-addon align="block-end" class="justify-between">
                                    <span class="text-xs text-muted-foreground" role="status">
                                        {{
                                            streaming() ? 'Alex is replying…' : 'Demo conversation'
                                        }}
                                    </span>
                                    <button
                                        uiInputGroupButton
                                        size="icon-sm"
                                        variant="default"
                                        [type]="streaming() ? 'button' : 'submit'"
                                        [attr.aria-label]="
                                            streaming() ? 'Stop reply' : 'Send message'
                                        "
                                        [disabled]="!streaming() && !canSend()"
                                        (click)="onComposerAction($event)"
                                    >
                                        <ui-icon
                                            [icon]="streaming() ? icons.stop : icons.send"
                                            aria-hidden="true"
                                        />
                                    </button>
                                </ui-input-group-addon>
                            </ui-input-group>
                        </form>
                        <p
                            id="message-composer-hint"
                            class="mt-2 text-xs leading-relaxed text-muted-foreground"
                        >
                            Enter to send · Shift + Enter for a new line
                        </p>
                    </footer>
                </div>
                <details
                    class="mx-auto mt-5 w-full max-w-xl rounded-xl border border-border bg-card px-4 py-3"
                >
                    <summary class="cursor-pointer text-sm font-medium">
                        Settings and scroll behavior
                    </summary>
                    <div class="mt-4 grid grid-cols-1 gap-4 wrap-anywhere">
                        <p class="text-sm leading-relaxed text-muted-foreground">
                            While a reply is streaming, scroll up or select text. The conversation
                            preserves your reading position. The arrow below takes you to the latest
                            message.
                        </p>
                        <div class="flex flex-wrap gap-2">
                            <button uiButton variant="outline" size="sm" (click)="prependHistory()">
                                Load history
                            </button>
                            <button
                                uiButton
                                variant="outline"
                                size="sm"
                                (click)="scroller.scrollToStart()"
                            >
                                Jump to the beginning
                            </button>
                            <button
                                uiButton
                                variant="outline"
                                size="sm"
                                [disabled]="!hasFirstMessage()"
                                (click)="scroller.scrollToMessage('message-1')"
                            >
                                Back to the first question
                            </button>
                            <button
                                uiButton
                                variant="outline"
                                size="sm"
                                (click)="scroller.scrollToEnd()"
                            >
                                Jump to the end
                            </button>
                        </div>
                        <button
                            uiButton
                            variant="outline"
                            size="sm"
                            class="w-fit"
                            [attr.aria-pressed]="autoScroll()"
                            (click)="toggleAutoScroll()"
                        >
                            Follow reply
                        </button>
                        <label uiLabel class="flex-wrap">
                            Initial position
                            <ui-select
                                class="w-44 max-w-full"
                                [items]="positions"
                                [value]="initialPosition()"
                                (valueChange)="changeInitialPosition($event)"
                            >
                                <ui-select-trigger size="sm" aria-label="Initial position">
                                    <ui-select-value />
                                </ui-select-trigger>
                                <ui-select-content [alignItemWithTrigger]="false" align="start">
                                    @for (option of positions; track option.value) {
                                        <ui-select-item [value]="option.value">
                                            {{ option.label }}
                                        </ui-select-item>
                                    }
                                </ui-select-content>
                            </ui-select>
                        </label>
                        <div class="flex flex-wrap gap-2">
                            <button
                                uiButton
                                variant="ghost"
                                size="sm"
                                [attr.aria-pressed]="showVisibility()"
                                (click)="toggleVisibility()"
                            >
                                Visible messages
                            </button>
                            <button
                                uiButton
                                variant="ghost"
                                size="sm"
                                [attr.aria-pressed]="dark()"
                                (click)="toggleTheme()"
                            >
                                Dark feed theme
                            </button>
                            <button
                                uiButton
                                variant="ghost"
                                size="sm"
                                [attr.aria-pressed]="rtl()"
                                (click)="toggleDirection()"
                            >
                                RTL feed
                            </button>
                        </div>
                        @if (showVisibility()) {
                            <iex-message-scroller-status />
                        }
                    </div>
                </details>
            </ui-message-scroller-provider>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageScrollerExamplesComponent {
    /**
     * Start with a short exchange showing both sides of the conversation. Users can load older
     * messages from settings. Keys stay stable when replies change or earlier messages are
     * prepended.
     */
    protected readonly messages = signal<readonly ConversationMessage[]>([
        {
            id: 'message-1',
            author: 'user',
            text: 'What is left to prepare for the release?',
            time: '10:24',
        },
        {
            id: 'message-2',
            author: 'alex',
            text: 'Review the core workflows, agree on copy and prepare resources for the team.\n\nI can explain each stage in more detail.',
            time: '10:25',
        },
    ]);
    protected readonly draft = signal('Tell me more about preparing the release.');
    protected readonly streaming = signal(false);
    protected readonly canSend = computed(
        () => this.draft().trim().length > 0 && !this.streaming(),
    );
    protected readonly hasFirstMessage = computed(() =>
        this.messages().some((message) => message.id === 'message-1'),
    );
    protected readonly autoScroll = signal(true);
    protected readonly positions: readonly {
        value: UiMessageScrollerDefaultScrollPosition;
        label: string;
    }[] = [
        { value: 'end', label: 'Latest message' },
        { value: 'start', label: 'Start of history' },
        { value: 'last-anchor', label: 'Last conversation' },
    ];
    protected readonly initialPosition = signal<UiMessageScrollerDefaultScrollPosition>('end');
    protected readonly showVisibility = signal(false);
    protected readonly dark = signal(false);
    protected readonly rtl = signal(false);
    protected readonly icons = { send: ArrowUp, reset: RotateCw, stop: Square } as const;
    private readonly messageInput = viewChild<ElementRef<HTMLTextAreaElement>>('messageInput');
    private timer: ReturnType<typeof setInterval> | null = null;
    private nextId = 3;
    private historyPage = 0;

    /**
     * Clears the timer when leaving the route so the discarded example releases its messages.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => this.stopStreaming());
    }

    /**
     * Saves typed text in a signal while preserving the caret. A native element check narrows
     * the event target without a type assertion.
     *
     * @param event Input event from the multiline composer.
     */
    protected updateDraft(event: Event): void {
        if (event.target instanceof HTMLTextAreaElement) {
            this.draft.set(event.target.value);
        }
    }

    /**
     * Sends a message through the native form without navigating away. The shared canSend check
     * prevents both the button and Enter from sending blank messages or interrupting an active
     * reply.
     *
     * @param event Native form submission.
     */
    protected submitMessage(event: Event): void {
        event.preventDefault();
        this.startConversation();
    }

    /**
     * Reuses one native button for sending and stopping replies. Stopping a reply cancels form
     * submission and returns focus to the composer without scrolling the page.
     *
     * @param event Click on the composer's primary button.
     */
    protected onComposerAction(event: MouseEvent): void {
        if (this.streaming()) {
            event.preventDefault();
            this.stopStreaming();
            this.messageInput()?.nativeElement.focus({ preventScroll: true });
        }
    }

    /**
     * Sends on Enter and inserts a line break on Shift+Enter. Preserves native input during IME
     * composition and while drafting a new question during a reply.
     *
     * @param event Key event in the composer.
     */
    protected onComposerKeydown(event: KeyboardEvent): void {
        if (event.key !== 'Enter' || event.shiftKey || event.isComposing || this.streaming()) {
            return;
        }

        event.preventDefault();
        this.startConversation();
    }

    /**
     * Clears the conversation and stops any pending reply. Keep the ID counter running so a new
     * message cannot reuse the key of a deleted row that the scroll controller may still
     * reference.
     */
    protected resetConversation(): void {
        this.stopStreaming();
        this.messages.set([]);
        this.draft.set('');
        this.historyPage = 0;
        this.messageInput()?.nativeElement.focus({ preventScroll: true });
    }

    /**
     * Prepends history without changing the Angular keys of existing rows. This lets users
     * check that the browser preserves their reading position.
     */
    protected prependHistory(): void {
        this.historyPage += 1;
        const older: readonly ConversationMessage[] = Array.from({ length: 4 }, (_, index) => ({
            id: `history-${this.historyPage}-${index}`,
            author: index % 2 === 0 ? 'user' : 'alex',
            text: `Earlier in this conversation: task ${this.historyPage}.${index + 1}. Requirements confirmed and team decisions recorded.`,
            time: 'Yesterday',
        }));
        this.messages.update((messages) => [...older, ...messages]);
    }

    /**
     * Anchors the new question once and updates one reply in place. Streaming fragments retain
     * the same messageId and DOM row.
     */
    protected startConversation(): void {
        if (!this.canSend()) {
            return;
        }

        const question = this.draft().trim();
        this.draft.set('');
        const questionId = `message-${this.nextId++}`;
        const answerId = `message-${this.nextId++}`;
        this.messages.update((messages) => [
            ...messages,
            {
                id: questionId,
                author: 'user',
                text: question,
                time: 'Now',
            },
            { id: answerId, author: 'alex', text: '', time: 'Now' },
        ]);
        this.streaming.set(true);
        this.messageInput()?.nativeElement.focus({ preventScroll: true });
        const paragraphs = [
            'Start with the core workflows. Every element should remain readable and keyboard accessible at any viewport width.',
            'Next, verify adding messages and loading history. New content should not move the reader while they review an earlier reply.',
            'Next, verify keyboard access and that reduced motion disables smooth transitions. Icons should remain compact.',
            'After checking themes, text direction and attachments, prepare notes for the team. They help reproduce decisions and continue without losing context.',
            'Finally, run the build and regression tests. The result should work consistently with both short replies and a long conversation history.',
        ];
        const chunks = paragraphs.join('\n\n').match(/\S+\s*/g) ?? [];
        let count = 0;
        this.timer = setInterval(() => {
            count = Math.min(chunks.length, count + 2);
            const text = chunks.slice(0, count).join('');
            this.messages.update((messages) =>
                messages.map((message) =>
                    message.id === answerId ? { ...message, text } : message,
                ),
            );
            if (count >= chunks.length) {
                this.stopStreaming();
            }
        }, 100);
    }

    /**
     * Stops the simulated stream and keeps the partial reply.
     */
    protected stopStreaming(): void {
        if (this.timer !== null) {
            clearInterval(this.timer);
            this.timer = null;
        }
        this.streaming.set(false);
    }

    /**
     * Toggles automatic following without recreating messages.
     */
    protected toggleAutoScroll(): void {
        this.autoScroll.update((value) => !value);
    }

    /**
     * Passes only supported history anchors to the scroller.
     * @param value Single position chosen from the listbox.
     */
    protected changeInitialPosition(value: UiSelectValue): void {
        if (value === 'start' || value === 'end' || value === 'last-anchor') {
            this.initialPosition.set(value);
        }
    }

    /**
     * Keeps the diagnostic subscription active only while its output is visible.
     */
    protected toggleVisibility(): void {
        this.showVisibility.update((value) => !value);
    }

    /**
     * Changes the feed theme to check semantic colors on surfaces and buttons.
     */
    protected toggleTheme(): void {
        this.dark.update((value) => !value);
    }

    /**
     * Mirrors message alignment and floating button placement.
     */
    protected toggleDirection(): void {
        this.rtl.update((value) => !value);
    }
}
