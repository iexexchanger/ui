# Swipe Actions

Reveal row commands with a swipe or use the visible action button.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add swipe-actions` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add swipe-actions` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add swipe-actions` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add swipe-actions` | `bun install` |

Import from `@ui/components/swipe-actions`.

## Anatomy

- `ui-swipe-actions` → [`UiSwipeActionsComponent`](../../packages/ui/components/swipe-actions/swipe-actions.component.ts)

## API

### UiSwipeActionsComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| actions | input | import("@angular/core").InputSignal&lt;readonly UiAction&lt;string&gt;[]&gt; | Ordered commands. Only enabled buttons emit an id. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible fallback for keyboard and switch input. |
| open | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Reflects the visibility of this row's actions. |
| invoked | output | import("@angular/core").OutputEmitterRef&lt;string&gt; | A deliberate button activation, never a swipe. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/swipe-actions-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 grid-cols-1 gap-3">
    <ui-swipe-actions [actions]="actions" (invoked)="last.set($event)">
        Project notes
    </ui-swipe-actions>
    <output class="text-sm text-muted-foreground">{{ last() }}</output>
</div>
```
