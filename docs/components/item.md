# Item

Arrange content and secondary actions in a list row.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add item` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add item` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add item` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add item` | `bun install` |

Import from `@ui/components/item`.

## Anatomy

- `ui-item, a[uiItem], button[uiItem], div[uiItem], li[uiItem]` → [`UiItemComponent`](../../packages/ui/components/item/item.component.ts)
- `ui-item-group` → [`UiItemGroupComponent`](../../packages/ui/components/item/item-group.component.ts)
- `ui-item-separator` → [`UiItemSeparatorComponent`](../../packages/ui/components/item/item-separator.component.ts)
- `ui-item-header` → [`UiItemHeaderComponent`](../../packages/ui/components/item/item-header.component.ts)
- `ui-item-footer` → [`UiItemFooterComponent`](../../packages/ui/components/item/item-footer.component.ts)
- `ui-item-content` → [`UiItemContentComponent`](../../packages/ui/components/item/item-content.component.ts)
- `ui-item-actions` → [`UiItemActionsComponent`](../../packages/ui/components/item/item-actions.component.ts)
- `ui-item-media` → [`UiItemMediaComponent`](../../packages/ui/components/item/item-media.component.ts)
- `ui-item-title` → [`UiItemTitleComponent`](../../packages/ui/components/item/item-title.component.ts)
- `ui-item-description` → [`UiItemDescriptionComponent`](../../packages/ui/components/item/item-description.component.ts)

## API

### UiItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |
| type | input | import("@angular/core").InputSignal&lt;"button" \| "submit" \| "reset"&gt; | Button type when the host is a native button. |
| variant | input | import("@angular/core").InputSignal&lt;UiItemVariant&gt; | Visual style of the item. |
| size | input | import("@angular/core").InputSignal&lt;UiItemSize&gt; | Size of the item. |

### UiItemGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiItemSeparatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiItemHeaderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiItemFooterComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiItemContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiItemActionsComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiItemMediaComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiItemMediaVariant&gt; | How to display the media. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiItemTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiItemDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/item-examples.component.ts) for imports, state, and event handlers.

```html
<ui-item-group>
    <ui-item>
        <ui-item-media>
            <span
                class="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground"
            >
                A
            </span>
        </ui-item-media>
        <ui-item-content>
            <ui-item-header>
                <ui-item-title>Admin order</ui-item-title>
                <ui-item-description>Created 2 minutes ago</ui-item-description>
            </ui-item-header>
            <ui-item-footer>
                <ui-badge variant="outline">Pending</ui-badge>
            </ui-item-footer>
        </ui-item-content>
        <ui-item-actions>
            <button uiButton size="sm" variant="outline">Open</button>
        </ui-item-actions>
    </ui-item>
    <ui-item-separator />
    <button uiItem>
        <ui-item-content>
            <ui-item-title>Clickable item</ui-item-title>
            <ui-item-description>Button host variant</ui-item-description>
        </ui-item-content>
    </button>
</ui-item-group>
```
