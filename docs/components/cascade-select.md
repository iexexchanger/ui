# Cascade Select

Narrow a choice through a series of dependent lists.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add cascade-select` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add cascade-select` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add cascade-select` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add cascade-select` | `bun install` |

Import from `@ui/components/cascade-select`.

## Anatomy

- `ui-cascade-select` → [`UiCascadeSelectComponent`](../../packages/ui/components/cascade-select/cascade-select.component.ts)

## API

### UiCascadeSelectComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| searchSize | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Search field density shared with Input and Input Group. Defaults to 40 px and scales the icon and clear button together. |
| items | input | import("@angular/core").InputSignal&lt;readonly UiCascadeSelectItem[]&gt; | Options for both levels of the selector. |
| value | model | import("@angular/core").ModelSignal&lt;UiCascadeSelectValue \| null&gt; | Selected value from the second-level child's `value` property. |
| selected | output | import("@angular/core").OutputEmitterRef&lt;UiCascadeSelectSelection \| null&gt; | Emits the complete selection. |
| placeholder | input | import("@angular/core").InputSignal&lt;string&gt; | Placeholder for the trigger button. |
| title | input | import("@angular/core").InputSignal&lt;string&gt; | Heading for the first level. |
| searchPlaceholder | input | import("@angular/core").InputSignal&lt;string&gt; | Placeholder for the search field. |
| emptyText | input | import("@angular/core").InputSignal&lt;string&gt; | Empty-state text for the first level. |
| emptyChildrenText | input | import("@angular/core").InputSignal&lt;string&gt; | Empty-state text for the second level. |
| backLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Back button label. |
| disabled | input | import("@angular/core").InputSignal&lt;boolean&gt; | Disables the selector. |
| searchable | input | import("@angular/core").InputSignal&lt;boolean&gt; | Shows the search field. |
| clearable | input | import("@angular/core").InputSignal&lt;boolean&gt; | Shows a button for clearing the selection. |
| closeOnSelect | input | import("@angular/core").InputSignal&lt;boolean&gt; | Closes the panel after the user selects a child. |
| mobileDrawer | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Uses a drawer below 1024 px when the adaptive profile enables it. Standalone installs keep the overlay by default. An explicit binding takes priority. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowUp`, `Backspace`, `End`, `Enter`, `Escape`, `Home`, `Space`, `Tab`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/cascade-select-examples.component.ts) for imports, state, and event handlers.

```html
<ui-cascade-select
    placeholder="Choose payout method"
    [items]="cascadeItems"
    [(value)]="cascadeValue"
/>
```
