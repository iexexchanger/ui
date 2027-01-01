# Kbd

Display a key or keyboard shortcut.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add kbd` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add kbd` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add kbd` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add kbd` | `bun install` |

Import from `@ui/components/kbd`.

## Anatomy

- `ui-kbd` → [`UiKbdComponent`](../../packages/ui/components/kbd/kbd.component.ts)
- `ui-kbd-group` → [`UiKbdGroupComponent`](../../packages/ui/components/kbd/kbd-group.component.ts)

## API

### UiKbdComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes supplied by the caller. |

### UiKbdGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original classes supplied by the caller. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/kbd-examples.component.ts) for imports, state, and event handlers.

```html
<ui-kbd-group>
    <ui-kbd>⌘</ui-kbd>
    <ui-kbd>K</ui-kbd>
</ui-kbd-group>
<ui-kbd-group>
    <ui-kbd>Shift</ui-kbd>
    <ui-kbd>Enter</ui-kbd>
</ui-kbd-group>
```
