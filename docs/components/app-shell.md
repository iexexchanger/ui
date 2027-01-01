# App Shell

Move one set of destinations from a bottom bar to a rail or a full sidebar.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add app-shell` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add app-shell` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add app-shell` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add app-shell` | `bun install` |

Import from `@ui/components/app-shell`.

## Anatomy

- `ui-bottom-navigation,ui-navigation-rail,ui-shell-navigation` → [`UiShellNavigationComponent`](../../packages/ui/components/app-shell/app-shell.component.ts)
- `ui-app-shell` → [`UiAppShellComponent`](../../packages/ui/components/app-shell/app-shell.component.ts)
- `ui-mobile-header` → [`UiMobileHeaderComponent`](../../packages/ui/components/app-shell/app-shell.component.ts)
- `ui-action-bar,ui-sticky-actions` → [`UiActionBarComponent`](../../packages/ui/components/app-shell/app-shell.component.ts)
- `button[uiFloatingActionButton]` → [`UiFloatingActionButtonComponent`](../../packages/ui/components/app-shell/app-shell.component.ts)

## API

### UiShellNavigationComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| items | input | import("@angular/core").InputSignal&lt;readonly UiDestination[]&gt; | Ordered, uniquely keyed destinations. |
| active | model | import("@angular/core").ModelSignal&lt;string \| null&gt; | Current local view. Links defer navigation and current state to the host router. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible landmark name. |
| position | input | import("@angular/core").InputSignal&lt;"bottom" \| "rail" \| "side"&gt; | Use a horizontal row, a compact rail or full labels. |

### UiAppShellComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| items | input | import("@angular/core").InputSignal&lt;readonly UiDestination[]&gt; | The same set of destinations is mounted in every position. |
| active | model | import("@angular/core").ModelSignal&lt;string \| null&gt; | Preserve this key in the router or in a parent signal. |
| navigationLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Name of the primary navigation landmark. |
| navigation | input | import("@angular/core").InputSignal&lt;"auto" \| "bottom" \| "rail" \| "side"&gt; | Override adaptive placement for this shell. |

### UiActionBarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| actions | input | import("@angular/core").InputSignal&lt;readonly UiToolbarAction[]&gt; | Higher priorities stay visible longer. |
| moreLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible overflow trigger label. |
| invoked | output | import("@angular/core").OutputEmitterRef&lt;string&gt; | The selected action id, emitted at most once per activation. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/app-shell-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 grid-cols-1 gap-3">
    <ui-app-shell [items]="pages" [(active)]="page">
        <ui-mobile-header>Workspace</ui-mobile-header>
        <p class="p-4">{{ page() }}</p>
    </ui-app-shell>
</div>
```
