# Horizontal Scroll

Let users scroll horizontally through a row of content.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add horizontal-scroll` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add horizontal-scroll` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add horizontal-scroll` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add horizontal-scroll` | `bun install` |

Import from `@ui/components/horizontal-scroll`.

## Anatomy

- `ui-horizontal-scroll` → [`UiHorizontalScrollComponent`](../../packages/ui/components/horizontal-scroll/horizontal-scroll.component.ts)

## API

### UiHorizontalScrollComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| itemSelector | input | import("@angular/core").InputSignal&lt;string&gt; | CSS selector for managed items. Mark each item with `data-ui-horizontal-scroll-item`. |
| trackClass | input | import("@angular/core").InputSignal&lt;string&gt; | Additional track classes. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible group label. |
| scrollLeftLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible label for the left arrow. |
| scrollRightLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible label for the right arrow. |

## Keyboard interaction

Keys handled by this component family include `ArrowLeft`, `ArrowRight`, `End`, `Home`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/horizontal-scroll-examples.component.ts) for imports, state, and event handlers.

```html
<ui-horizontal-scroll trackClass="example-scroll-strip">
    @for (tile of scrollTiles; track tile) {
        <button uiButton variant="outline" data-ui-horizontal-scroll-item class="h-20 min-w-40">
            {{ tile }}
        </button>
    }
</ui-horizontal-scroll>
```
