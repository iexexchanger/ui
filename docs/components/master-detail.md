# Master Detail

Keep the same selection and editor when a two-pane view narrows.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add master-detail` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add master-detail` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add master-detail` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add master-detail` | `bun install` |

Import from `@ui/components/master-detail`.

## Anatomy

- `ui-master-detail` → [`UiMasterDetailComponent`](../../packages/ui/components/master-detail/master-detail.component.ts)

## API

### UiMasterDetailComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| breakpoint | input | import("@angular/core").InputSignal&lt;number&gt; | Local width below which one pane at a time is shown. |
| detailOpen | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Open the detail after selecting a record. Back requests false only in compact mode. |
| backLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Localized label for returning to the list. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/master-detail-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 grid-cols-1 gap-3">
    <ui-master-detail [(detailOpen)]="open">
        <div uiMasterList class="grid gap-1">
            @for (item of items; track item) {
                <button
                    type="button"
                    class="min-h-11 rounded-md border px-3 text-start"
                    (click)="active.set(item); open.set(true)"
                >
                    {{ item }}
                </button>
            }
        </div>
        <article class="rounded-md border p-3">
            <h3 class="font-medium">{{ active() }}</h3>
            <p class="text-muted-foreground">Delivery preferences</p>
        </article>
    </ui-master-detail>
</div>
```
