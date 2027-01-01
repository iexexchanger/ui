# Tree

Explore and select items in an expandable hierarchy.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add tree` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add tree` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add tree` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add tree` | `bun install` |

Import from `@ui/components/tree`.

## Anatomy

- `ui-tree` → [`UiTreeComponent`](../../packages/ui/components/tree/tree.component.ts)

## API

### UiTreeComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| nodes | input | import("@angular/core").InputSignal&lt;readonly UiTreeNode[]&gt; | Hierarchy with stable unique IDs. Replacing the array refreshes the visible branches. |
| aria-label | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name describing the tree's contents. |
| emptyText | input | import("@angular/core").InputSignal&lt;string&gt; | Message shown when the root has no nodes. |
| selectionMode | input | import("@angular/core").InputSignal&lt;UiTreeSelectionMode&gt; | Disables selection or allows one or multiple selected nodes. |
| expandedIds | model | import("@angular/core").ModelSignal&lt;readonly string[]&gt; | Preserves child expansion state when a parent collapses. |
| selectedIds | model | import("@angular/core").ModelSignal&lt;readonly string[]&gt; | Stable selection keys independent of node visibility. Single selection emits an empty array or one key. |
| activated | output | import("@angular/core").OutputEmitterRef&lt;UiTreeNode&gt; | Reports explicit activation by label click or Enter even with selection disabled. |
| density | input | import("@angular/core").InputSignal&lt;UiListDensity&gt; | Matches row height to the list selection controls. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Sets available height and additional root classes. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Enter`, `Home`, `Space`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/tree-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 gap-3">
    <ui-tree
        aria-label="Project files"
        [nodes]="files"
        selectionMode="multiple"
        [(expandedIds)]="expanded"
        [(selectedIds)]="selection"
        class="max-h-72"
    />
    <p class="text-sm text-muted-foreground" role="status">
        {{ selection().length }} selected · {{ expanded().length }} open folders
    </p>
    <details>
        <summary class="cursor-pointer text-sm font-medium">Compact, right to left</summary>
        <ui-tree
            dir="rtl"
            class="mt-2"
            density="compact"
            aria-label="Project files, right to left"
            [nodes]="files"
            [expandedIds]="['docs']"
        />
    </details>
</div>
```
