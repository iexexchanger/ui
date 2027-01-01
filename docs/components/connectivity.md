# Connectivity

Show browser connectivity changes and offer a manual retry when offline.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add connectivity` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add connectivity` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add connectivity` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add connectivity` | `bun install` |

Import from `@ui/components/connectivity`.

## Anatomy

- `ui-connectivity-banner,ui-offline-indicator` → [`UiConnectivityBannerComponent`](../../packages/ui/components/connectivity/connectivity.component.ts)

## API

### UiConnectivityBannerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| showOnline | input | import("@angular/core").InputSignal&lt;boolean&gt; | Show the initial connected state as well as recovery. |
| offlineLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Message when the browser reports a loss of connectivity. |
| onlineLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Message after a connection event. |
| retryLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Label for an explicit retry. |
| retry | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Hosts choose which operation, if any, may be attempted again. |
| changed | output | import("@angular/core").OutputEmitterRef&lt;boolean&gt; | Notify changes after the initial reading. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/connectivity-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 grid-cols-1 gap-3">
    <ui-connectivity-banner [showOnline]="true" (retry)="requested.set(true)" />
    @if (requested()) {
        <p>Retry requested</p>
    }
</div>
```
