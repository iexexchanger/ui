# Message Scroller

Manage the scroll position as new messages arrive.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add message-scroller` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add message-scroller` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add message-scroller` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add message-scroller` | `bun install` |

Import from `@ui/components/message-scroller`.

## Anatomy

- `button[uiMessageScrollerButton]` → [`UiMessageScrollerButtonComponent`](../../packages/ui/components/message-scroller/message-scroller-button.component.ts)
- `ui-message-scroller-content, [uiMessageScrollerContent]` → [`UiMessageScrollerContentComponent`](../../packages/ui/components/message-scroller/message-scroller-content.component.ts)
- `ui-message-scroller-item, [uiMessageScrollerItem]` → [`UiMessageScrollerItemComponent`](../../packages/ui/components/message-scroller/message-scroller-item.component.ts)
- `ui-message-scroller-provider, [uiMessageScrollerProvider]` → [`UiMessageScrollerProviderComponent`](../../packages/ui/components/message-scroller/message-scroller-provider.component.ts)
- `ui-message-scroller-viewport, [uiMessageScrollerViewport]` → [`UiMessageScrollerViewportComponent`](../../packages/ui/components/message-scroller/message-scroller-viewport.component.ts)
- `ui-message-scroller, [uiMessageScroller]` → [`UiMessageScrollerComponent`](../../packages/ui/components/message-scroller/message-scroller.component.ts)

## API

### UiMessageScrollerButtonComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| direction | input | import("@angular/core").InputSignal&lt;UiMessageScrollerDirection&gt; | Determines the button's position and accessible label. |
| behavior | input | import("@angular/core").InputSignal&lt;ScrollBehavior&gt; | The controller disables smooth scrolling when the system requests reduced motion. |
| variant | input | import("@angular/core").InputSignal&lt;UiButtonVariant&gt; | Uses the library's shared button variants for color and size. |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Explicitly disables the button independently of whether the history edge is visible. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Overrides the default localized label, including for custom icons. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiMessageScrollerContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Applies custom classes after the defaults so callers can override spacing and sizing. |
| spacerClassName | input | import("@angular/core").InputSignal&lt;string&gt; | Styles the spacer, for example its background. The controller owns its height to keep anchoring accurate. |

### UiMessageScrollerItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Applies custom classes after the defaults so callers can override spacing and sizing. |
| messageId | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Stable ID for navigation and visibility tracking. Keep IDs unique when loading older messages. |
| scrollAnchor | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Marks a new exchange to anchor at the reading line. Replies and streamed fragments of the current response should not create another anchor. |

### UiMessageScrollerProviderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| autoScroll | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Opts into following the last message as it grows. Scrolling up to read earlier text pauses following until the reader returns to the end. |
| defaultScrollPosition | input | import("@angular/core").InputSignal&lt;UiMessageScrollerDefaultScrollPosition&gt; | Initial position when messages first appear. An empty state does not consume it. |
| scrollEdgeThreshold | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Edge tolerance that keeps buttons hidden for negligible fractional overflow. |
| scrollPreviousItemPeek | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Height in pixels of the previous row left visible above a new exchange. |
| scrollMargin | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Extra space at the reading line, for example below a sticky toolbar. |

### UiMessageScrollerViewportComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Applies custom classes after the defaults so callers can override spacing and sizing. |
| preserveScrollOnPrepend | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Preserves the visible row when older messages are prepended. Disable when the application deliberately replaces the entire conversation. |

### UiMessageScrollerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Applies custom classes after the defaults so callers can override spacing and sizing. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowUp`, `End`, `Enter`, `Home`, `PageDown`, `PageUp`, `Space`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/message-scroller-examples.component.ts) for imports, state, and event handlers.

```html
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
                                <p class="max-w-64 text-sm leading-relaxed text-muted-foreground">
                                    Ask a question below to see a reply appear gradually.
                                </p>
                            </div>
                        }
                        @for (message of messages(); track message.id) {
                            <ui-message-scroller-item
                                [messageId]="message.id"
                                [scrollAnchor]="message.author === 'user'"
                            >
                                <ui-message [align]="message.author === 'user' ? 'end' : 'start'">
                                    <ui-message-content>
                                        <ui-message-header>
                                            {{ message.author === 'user' ? 'You' : 'Alex' }}
                                        </ui-message-header>
                                        <ui-bubble
                                            [variant]="
                                                message.author === 'user' ? 'secondary' : 'ghost'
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
                                {{ streaming() ? 'Alex is replying…' : 'Demo conversation' }}
                            </span>
                            <button
                                uiInputGroupButton
                                size="icon-sm"
                                variant="default"
                                [type]="streaming() ? 'button' : 'submit'"
                                [attr.aria-label]="streaming() ? 'Stop reply' : 'Send message'"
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
                    While a reply is streaming, scroll up or select text. The conversation preserves
                    your reading position. The arrow below takes you to the latest message.
                </p>
                <div class="flex flex-wrap gap-2">
                    <button uiButton variant="outline" size="sm" (click)="prependHistory()">
                        Load history
                    </button>
                    <button uiButton variant="outline" size="sm" (click)="scroller.scrollToStart()">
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
                    <button uiButton variant="outline" size="sm" (click)="scroller.scrollToEnd()">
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
```
