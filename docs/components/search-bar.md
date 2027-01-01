# Search Bar

Submit a query and optionally keep recent searches in memory.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add search-bar` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add search-bar` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add search-bar` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add search-bar` | `bun install` |

Import from `@ui/components/search-bar`.

## Anatomy

- `ui-search-bar` → [`UiSearchBarComponent`](../../packages/ui/components/search-bar/search-bar.component.ts)

## API

### UiSearchBarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| query | model | import("@angular/core").ModelSignal&lt;string&gt; | Raw editor value, including unfinished input. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for the field, region and submission action. |
| suggestions | input | import("@angular/core").InputSignal&lt;readonly string[]&gt; | Additional suggestions supplied by the application. |
| historyLimit | input | import("@angular/core").InputSignal&lt;number&gt; | Retain at most this many recent queries in memory. Reducing the limit discards older entries. Zero (the default) clears history and disables collection. |
| clearLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Removes only this instance's local entries. |
| submitted | output | import("@angular/core").OutputEmitterRef&lt;string&gt; | A trimmed non-empty query, submitted once by Enter or a click. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/search-bar-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 grid-cols-1 gap-3">
    <ui-search-bar [historyLimit]="3" [suggestions]="places" (submitted)="result.set($event)" />
    @if (result()) {
        <output class="wrap-anywhere">Submitted {{ result() }}</output>
    }
</div>
```
