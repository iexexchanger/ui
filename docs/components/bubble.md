# Bubble

Style an individual message in a conversation.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add bubble` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add bubble` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add bubble` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add bubble` | `bun install` |

Import from `@ui/components/bubble`.

## Anatomy

- `ui-bubble-content, [uiBubbleContent]` → [`UiBubbleContentComponent`](../../packages/ui/components/bubble/bubble-content.component.ts)
- `ui-bubble-group, [uiBubbleGroup]` → [`UiBubbleGroupComponent`](../../packages/ui/components/bubble/bubble-group.component.ts)
- `ui-bubble-reactions, [uiBubbleReactions]` → [`UiBubbleReactionsComponent`](../../packages/ui/components/bubble/bubble-reactions.component.ts)
- `ui-bubble, [uiBubble]` → [`UiBubbleComponent`](../../packages/ui/components/bubble/bubble.component.ts)

## API

### UiBubbleContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom styles follow the base classes so callers can adjust padding and dimensions. |

### UiBubbleGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom styles follow the base classes so callers can adjust padding and dimensions. |

### UiBubbleReactionsComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom styles follow the base classes so callers can adjust padding and dimensions. |
| side | input | import("@angular/core").InputSignal&lt;UiBubbleReactionsSide&gt; | Vertical edge where reactions appear. |
| align | input | import("@angular/core").InputSignal&lt;UiBubbleAlign&gt; | Logical horizontal edge. `end` is the right edge in LTR. |

### UiBubbleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiBubbleVariant&gt; | Defaults to the theme's primary color. Use `secondary` or `outline` for incoming messages. |
| align | input | import("@angular/core").InputSignal&lt;UiBubbleAlign&gt; | The logical edge also applies to Bubble outside a Message. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Application classes can override the width limit and other dimensions. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/bubble-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid gap-4 sm:grid-cols-2">
    @for (variant of bubbleVariants; track variant) {
        <section class="grid gap-2">
            <h3 class="text-sm font-medium">{{ variant }}</h3>
            <ui-bubble [variant]="variant">
                <ui-bubble-content>Make every message part of your interface.</ui-bubble-content>
            </ui-bubble>
        </section>
    }
    <section class="grid gap-2" dir="rtl">
        <h3 class="text-sm font-medium">Right-to-left alignment</h3>
        <ui-bubble variant="secondary" align="end">
            <ui-bubble-content>Logical alignment follows the text direction.</ui-bubble-content>
        </ui-bubble>
    </section>
</div>
```
