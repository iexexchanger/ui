# Resizable

Resize adjacent panels with a pointer or the keyboard.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add resizable` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add resizable` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add resizable` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add resizable` | `bun install` |

Import from `@ui/components/resizable`.

## Anatomy

- `ui-resizable` → [`UiResizableComponent`](../../packages/ui/components/resizable/resizable.component.ts)

## API

### UiResizableComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name of the first panel for the resize control. |
| size | model | import("@angular/core").ModelSignal&lt;number&gt; | First panel's percentage of available space, excluding the separator. Clamps out-of-range external values for display only. |
| minSize | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Minimum percentage for the first panel. |
| maxSize | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Maximum percentage for the first panel. `minSize` takes precedence if the limits conflict. |
| step | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Arrow key increment in percentage points. Use steps as small as 0.01 for finer control. |
| orientation | input | import("@angular/core").InputSignal&lt;UiResizableOrientation&gt; | Direction of movement, perpendicular to the separator. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables resizing and cancels any drag in progress. |
| resizeEnd | output | import("@angular/core").OutputEmitterRef&lt;number&gt; | Emits a completed resize without intermediate drag updates. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Escape`, `Home`.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/resizable-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 gap-3 text-sm">
    <div class="flex flex-wrap justify-between gap-2">
        <label uiLabel>
            <ui-checkbox [(checked)]="stack" />
            Stack vertically
        </label>
        <span class="tabular-nums">Files {{ size() }}%</span>
    </div>
    <ui-resizable
        label="Files"
        [(size)]="size"
        [minSize]="20"
        [maxSize]="80"
        [orientation]="stack() ? 'vertical' : 'horizontal'"
        class="h-48 overflow-hidden rounded-lg border"
    >
        <div uiResizablePrimary class="grid h-full place-items-center bg-muted font-medium">
            Files
        </div>
        <div uiResizableSecondary class="grid h-full place-items-center bg-card font-medium">
            Preview
        </div>
    </ui-resizable>
</div>
```
