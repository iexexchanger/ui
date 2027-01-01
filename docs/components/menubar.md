# Menubar

Organize keyboard-accessible menus in a single bar.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add menubar` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add menubar` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add menubar` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add menubar` | `bun install` |

Import from `@ui/components/menubar`.

## Anatomy

- `ui-menubar-menu` → [`UiMenubarMenuComponent`](../../packages/ui/components/menubar/menubar.component.ts)
- `ui-menubar` → [`UiMenubarComponent`](../../packages/ui/components/menubar/menubar.component.ts)

## API

### UiMenubarMenuComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | The visible button label also names the panel and supplies typeahead text. |
| align | input | import("@angular/core").InputSignal&lt;UiDropdownMenuAlign&gt; |  |
| panelClass | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| modal | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | A modal menu blocks scrolling and background clicks until dismissal. Set to `false` for use in nonmodal toolbars. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | External ID and state. Without `open`, use the saved `defaultOpen` value. |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| open | model | import("@angular/core").ModelSignal&lt;boolean \| null&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| loop | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Returns this level's keyboard wrapping setting or inherits it from the parent. |

### UiMenubarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| dir | input | import("@angular/core").InputSignal&lt;"ltr" \| "rtl" \| null&gt; |  |
| loop | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Escape`, `Home`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/menubar-examples.component.ts) for imports, state, and event handlers.

```html
<ui-menubar ariaLabel="Document editor">
    <ui-menubar-menu label="File">
        <ui-dropdown-menu-item (selected)="action.set('New document')">
            New document
        </ui-dropdown-menu-item>
        <ui-dropdown-menu-item (selected)="action.set('Save')">Save</ui-dropdown-menu-item>
        <ui-dropdown-menu-separator />
        <ui-dropdown-menu-item disabled>Print</ui-dropdown-menu-item>
    </ui-menubar-menu>
    <ui-menubar-menu label="Edit">
        <ui-dropdown-menu-item (selected)="action.set('Undo')">Undo</ui-dropdown-menu-item>
        <ui-dropdown-menu-item (selected)="action.set('Redo')">Redo</ui-dropdown-menu-item>
    </ui-menubar-menu>
    <ui-menubar-menu label="View">
        <ui-dropdown-menu-checkbox-item [(checked)]="statusVisible">
            Status bar
        </ui-dropdown-menu-checkbox-item>
    </ui-menubar-menu>
</ui-menubar>
@if (statusVisible()) {
    <p role="status" class="mt-3 text-sm text-muted-foreground">Selected action: {{ action() }}</p>
}
```
