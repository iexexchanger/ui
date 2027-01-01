# Message Scroller

A native scrolling message feed that anchors new exchanges, follows streamed replies, preserves the reader's position, and navigates by message ID. Import it from `@ui/components/message-scroller`.

```html
<ui-message-scroller-provider #conversation="uiMessageScroller" autoScroll>
    <ui-message-scroller class="h-[28rem] rounded-xl border">
        <ui-message-scroller-viewport aria-label="Team conversation">
            <ui-message-scroller-content class="p-4" aria-label="Messages" [attr.aria-busy]="streaming()">
                @for (message of messages(); track message.id) {
                    <ui-message-scroller-item [messageId]="message.id" [scrollAnchor]="message.role === 'user'">
                        <ui-message [align]="message.role === 'user' ? 'end' : 'start'">
                            <ui-message-content>
                                <ui-bubble [variant]="message.role === 'user' ? 'secondary' : 'ghost'">
                                    <ui-bubble-content>{{ message.text }}</ui-bubble-content>
                                </ui-bubble>
                            </ui-message-content>
                        </ui-message>
                    </ui-message-scroller-item>
                }
            </ui-message-scroller-content>
        </ui-message-scroller-viewport>
        <button uiMessageScrollerButton></button>
    </ui-message-scroller>
    <button uiButton (click)="conversation.scrollToMessage('message-42')">Jump to message</button>
</ui-message-scroller-provider>
```

Provider sets no height. **Constrain the height of Root** or place it in a bounded flex layout with `min-h-0`. Each Provider needs one Viewport and one Content. Use separate providers for independent conversations. Import the `message`, `bubble`, and `avatar` presentation components separately, or supply your own row content.

## Parts and inputs

| Part | Selector | Inputs and defaults |
| --- | --- | --- |
| `UiMessageScrollerProviderComponent` | `ui-message-scroller-provider`, `[uiMessageScrollerProvider]` | `autoScroll=false`, `defaultScrollPosition='end'`, `scrollEdgeThreshold=8`, `scrollPreviousItemPeek=64`, `scrollMargin=0` |
| `UiMessageScrollerComponent` | `ui-message-scroller`, `[uiMessageScroller]` | `class` |
| `UiMessageScrollerViewportComponent` | `ui-message-scroller-viewport`, `[uiMessageScrollerViewport]` | `preserveScrollOnPrepend=true`, `class` |
| `UiMessageScrollerContentComponent` | `ui-message-scroller-content`, `[uiMessageScrollerContent]` | `spacerClassName`, `class` |
| `UiMessageScrollerItemComponent` | `ui-message-scroller-item`, `[uiMessageScrollerItem]` | `messageId: string \| null=null`, `scrollAnchor=false`, `class` |
| `UiMessageScrollerButtonComponent` | `button[uiMessageScrollerButton]` | `direction='end'`, `behavior='smooth'`, `variant='secondary'`, `size='icon-sm'`, `disabled=false`, `aria-label`, `class` |

Initial positions are `start`, `end`, and `last-anchor`. With `last-anchor`, a conversation longer than the reading area opens at the start of the latest exchange. Short exchanges open at the end without extra blank space. If the feed starts empty, the initial position applies once messages load. An explicit command takes precedence.

Numeric inputs use CSS pixels. The scroller normalizes negative and nonfinite values. `scrollPreviousItemPeek` leaves part of the preceding message visible above a new exchange. `scrollMargin` adds space at the reading position, for example below a sticky element.

Every part except Provider exposes a matching `data-slot`. Root and Viewport expose `data-scrollable` (`start`, `end`, `start end`), `data-pending-scroll` before the initial scroll, and `data-autoscrolling` while smoothly scrolling to the end. Item exposes `data-message-id` and `data-scroll-anchor="true|false"`. Button exposes `data-direction`, `data-active="true|false"`, `data-size`, and `data-variant`.

## Commands and signals

```ts
import { Component } from '@angular/core';
import {
    injectUiMessageScroller,
    injectUiMessageScrollerScrollable,
    injectUiMessageScrollerVisibility,
} from '@ui/components/message-scroller';

/**
 * Place custom navigation inside the Provider for the current conversation.
 * Angular releases the visibility subscription when it destroys the component.
 */
@Component({
    selector: 'app-conversation-navigation',
    template: `<button type="button" [disabled]="!edges().end" (click)="scroller.scrollToEnd()">Latest message</button>`,
})
export class ConversationNavigationComponent {
    protected readonly scroller = injectUiMessageScroller();
    protected readonly edges = injectUiMessageScrollerScrollable();
    protected readonly visibility = injectUiMessageScrollerVisibility();
}
```

Call the helpers in an Angular injection context, such as a field initializer or constructor of a child component inside Provider. Store the result for use in the template.

- `scrollToStart({ behavior? })` scrolls to the beginning and stops following new content.
- `scrollToEnd({ behavior? })` scrolls to the end and resumes following if `autoScroll=true`.
- `scrollToMessage(id, { align?, behavior?, scrollMargin? })` scrolls to a message. Set `align` to `start` (default), `center`, `end`, or `nearest`. Set `behavior` to `smooth` (default), `auto`, or `instant`.
- Commands return a `boolean`. Once messages are mounted, an unknown ID returns `false`. Before the first load, the scroller queues a nonempty ID and returns `true`. It checks the queue against the first nonempty batch, then stops waiting for missing rows.
- `scrollable()` returns `{ start, end }`. Extra space after a short exchange leaves the end button inactive.
- `visibility()` returns `{ visibleMessageIds, currentAnchorId }`. IDs follow document order and account for the reading offset of `scrollMargin + scrollPreviousItemPeek`. The current anchor can already be above the visible area.

Provider also exposes the commands and `scrollable` through `#conversation="uiMessageScroller"`.

## Handling updates

Opening at the end **does not enable following**. Set `autoScroll` to keep the end visible as a reply grows. Wheel, touch, scroll keys, text selection, and activation of a nested link or button return control to the reader. Reaching the end manually or calling the end command resumes following.

Set `scrollAnchor` at the start of each exchange, typically on the user's question. The scroller pins the new row with a glimpse of the previous one. As the reply grows, the extra space below it shrinks. Once the reply fills the viewport, following takes over. If multiple exchanges arrive together while following is active, the feed stays at the end.

For a streamed reply, update the text of **the same row** and keep its `messageId`. Avoid creating an anchor for each chunk. IDs must be unique and stable. `@for (...; track message.id)` preserves DOM identity when you prepend messages.

Loading older messages preserves the first visible row, even if attachments above it resize later. When native scroll anchoring already preserved the position, the scroller skips the adjustment. An explicit message command holds its target while row sizes settle. The reader's first gesture releases it. A gesture between a DOM update and the next frame also cancels a pending anchor for a new question, so deferred layout work cannot pull the reader back after Home or a wheel scroll. If a row changes size during native keyboard scrolling, the viewport continues to the requested position.

While following, a shorter history or taller Viewport can cause the browser to clamp `scrollTop` to the new end before ResizeObserver fires. That adjustment preserves following. Wheel, touch, scroll keys, scrollbar interaction, and text selection still return control to the reader.

## Performance and lifecycle

Each feed uses native scrolling, a single batched `requestAnimationFrame`, ResizeObserver, and MutationObserver. Ordinary scrolling relies on cached coordinates and binary search, avoiding a measurement of every DOM row. Content and size changes trigger geometry updates. Nested rich-text insertions require inspecting only the changed subtrees. Adding, removing, or moving rows updates the actual DOM order in one linear pass, including custom wrappers. Visibility tracking starts only when you call `injectUiMessageScrollerVisibility()` and stops when the last consumer is destroyed.

A text change or targeted ResizeObserver notification marks the affected message. The controller measures from the changed row onward and checks two reference rows to confirm earlier coordinates are still valid. Streaming the last reply therefore avoids remeasuring older messages and their `display: contents` wrappers. Reordering, changes in width, padding or gaps, and resizes of unknown origin require a full snapshot. Geometry processing and state reconciliation may still traverse the history linearly, so the total JavaScript cost per frame can grow with the feed.

Rows use `content-visibility: auto` with a 160 px height estimate. They stay in the DOM for browser search and accessibility. This optimizes rendering and **keeps every row mounted**. For very large histories, limit the loaded set or use an external virtualizer with its own position tracking. Compatibility depends on the virtualizer.

Provider releases listeners, observers, scheduled frames, the smooth-scroll completion timer, and row references. SSR allocates no browser resources. The initial position applies after the first browser render. An empty history stays visible.

## Styling and accessibility

The `base-rhea` layout uses 32 px between rows. Content accepts custom `gap-*` classes and padding. The viewport reserves room for a thin native scrollbar. The 28 px buttons use a compact Lucide arrow. Logical centering supports RTL. Button transitions animate only transform and opacity. `prefers-reduced-motion` disables animation and smooth scrolling.

Jump controls use native buttons with `type="button"` so scrolling never submits a surrounding form. Canceling activation preserves the reading position and focus.

Viewport supports keyboard access. Give it `aria-label` or `aria-labelledby`. Content defaults to `role="log"` and `aria-relevant="additions"` to avoid announcing each streamed chunk. Set `aria-busy` during streaming. You can override the role and ARIA settings with standard attributes. Hidden buttons have `inert` and `aria-hidden` and leave the tab order. After button navigation, focus returns to the reading area.

## Source

The implementation follows [shadcn/ui Base Message Scroller](https://ui.shadcn.com/docs/components/base/message-scroller) and the [interaction package in the repository](https://github.com/shadcn-ui/ui/tree/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/packages/react/src/message-scroller) at revision `3ba91b1cc83e1bbe4ab35a422ff2a694849c5048`. Angular signals and dependency injection replace React hooks. Visibility uses cached geometry without a separate IntersectionObserver. See [LICENSE.upstream.md](./LICENSE.upstream.md) for attribution.
