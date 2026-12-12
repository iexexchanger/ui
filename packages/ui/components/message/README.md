# Message

Compose messages from an avatar, author, body, timestamp, and actions. Import Message from `@ui/components/message`. Bubble surfaces and avatars are available separately from `@ui/components/bubble` and `@ui/components/avatar`. When installing through the registry, include the families you use alongside `message`.

```html
<ui-message-group>
    <ui-message>
        <ui-message-avatar>
            <ui-avatar><ui-avatar-fallback>AS</ui-avatar-fallback></ui-avatar>
        </ui-message-avatar>
        <ui-message-content>
            <ui-message-header>Anna Smirnova</ui-message-header>
            <ui-bubble variant="secondary">
                <ui-bubble-content>The design is ready. Take a look at the new screen.</ui-bubble-content>
            </ui-bubble>
            <ui-message-footer><time datetime="2026-09-09T10:24">10:24</time></ui-message-footer>
        </ui-message-content>
    </ui-message>
    <ui-message align="end">
        <ui-message-content>
            <ui-bubble><ui-bubble-content>Thanks, I'm looking at it now!</ui-bubble-content></ui-bubble>
            <ui-message-footer>Read</ui-message-footer>
        </ui-message-content>
    </ui-message>
</ui-message-group>
```

## Parts and API

| Part | Selectors | Inputs |
| --- | --- | --- |
| `UiMessageGroupComponent` | `ui-message-group`, `[uiMessageGroup]` | `class` |
| `UiMessageComponent` | `ui-message`, `[uiMessage]` | `align: 'start' \| 'end'` (default `start`), `class` |
| `UiMessageAvatarComponent` | `ui-message-avatar`, `[uiMessageAvatar]` | `class` |
| `UiMessageContentComponent` | `ui-message-content`, `[uiMessageContent]` | `class` |
| `UiMessageHeaderComponent` | `ui-message-header`, `[uiMessageHeader]` | `class` |
| `UiMessageFooterComponent` | `ui-message-footer`, `[uiMessageFooter]` | `class` |

Each part exposes a matching `data-slot`. The root also exposes `data-align`. Native selectors let you use `article`, `header`, and `footer` without extra wrappers. Your application sets roles and ARIA attributes. Messages receive no interactive role, focus, or live region by default.

## Layout

Messages in a group sit 8 px apart. The gap between avatar and content is 8 px. The header, body, and actions are 10 px apart. The avatar column is at least 32 px wide. Headers and actions use 12 px text, and the body uses 14 px. Colors and typography come from the iEX UI theme.

`align="end"` moves the avatar and aligns the header, Bubble, and actions to the outgoing side. The text keeps its natural reading direction. `dir="rtl"` mirrors the logical edges. With a `ghost` surface, the caption and actions drop their side padding to align with the start of the text.

**CSS Grid and Subgrid align the avatar with the message body.** The upstream layout uses a fixed offset to account for the actions. Here CSS accounts for actual header height and wrapping actions without ResizeObserver, timers, or JavaScript measurements. Browser support follows the Angular 22 target.

Place Header and Footer directly inside MessageContent. Each occupies a separate row. All other nodes form the body. Empty headers and action rows leave no gaps. Messages without an avatar omit the avatar column.

## Grouping, actions, and attachments

Show the avatar only on the author's last message. Leave an empty `<ui-message-avatar />` on earlier messages to preserve the column. Separate groups, dates, and statuses with `Marker` or `Separator`.

MessageContent accepts multiple bubbles, lists, images, attachments, and rich text. Use BubbleReactions for reactions. For actions, use a standard `UiButtonComponent` and set `aria-label` if the button has no visible text. Messages store no application data and make no network requests.

## Source

The implementation follows [shadcn/ui Base Message](https://ui.shadcn.com/docs/components/base/message) and the [Message source](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/message.tsx) at revision `3ba91b1cc83e1bbe4ab35a422ff2a694849c5048`. Native Angular selectors replace polymorphic `render`. See [LICENSE.upstream.md](./LICENSE.upstream.md) for attribution.
