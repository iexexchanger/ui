# Pull to Refresh

Request a refresh at the top of a scroll region or use the refresh button.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add pull-to-refresh` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add pull-to-refresh` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add pull-to-refresh` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add pull-to-refresh` | `bun install` |

Import from `@ui/components/pull-to-refresh`.

## Anatomy

- `ui-pull-to-refresh` → [`UiPullToRefreshComponent`](../../packages/ui/components/pull-to-refresh/pull-to-refresh.component.ts)
- `ui-scroll-to-top` → [`UiScrollToTopComponent`](../../packages/ui/components/pull-to-refresh/pull-to-refresh.component.ts)

## API

### UiPullToRefreshComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| loading | input | import("@angular/core").InputSignal&lt;boolean&gt; | While pending, further pulls and manual refreshes are ignored. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Label of the non-gesture alternative. |
| loadingLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Status displayed until the host completes the request. |
| refresh | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | One request per completed pull or button activation. |

### UiScrollToTopComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| target | input | import("@angular/core").InputSignal&lt;HTMLElement \| undefined&gt; | The optional independent scroll container. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Visible and accessible command. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/pull-to-refresh-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 grid-cols-1 gap-3">
    <ui-pull-to-refresh (refresh)="refresh()">
        <div class="p-3">
            Refresh count
            <output>{{ count() }}</output>
        </div>
    </ui-pull-to-refresh>
</div>
```
