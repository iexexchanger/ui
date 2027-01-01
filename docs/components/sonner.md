# Sonner

Manage a queue of short notifications.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add sonner` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add sonner` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add sonner` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add sonner` | `bun install` |

Import from `@ui/components/sonner`.

## Anatomy

- `ui-sonner` → [`UiSonnerComponent`](../../packages/ui/components/sonner/sonner.component.ts)

## API

### UiSonnerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string&gt; | Unique destination ID. Each ID corresponds to a single mounted host. |
| position | input | import("@angular/core").InputSignal&lt;UiToastPosition&gt; | Position of new messages for this destination. |
| duration | input | import("@angular/core").InputSignal&lt;number&gt; | Display time in milliseconds. Set `Infinity` to keep a message visible until dismissed. |
| gap | input | import("@angular/core").InputSignal&lt;number&gt; | Gap between cards in the expanded stack, in pixels. |
| visibleToasts | input | import("@angular/core").InputSignal&lt;number&gt; | Maximum number of visible cards. Available height may reduce this limit. |
| expand | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keeps the stack expanded. Timers continue running until the user interacts with it. |
| closeButton | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | The close button also respects each entry's `dismissible` setting. |
| richColors | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Semantic colors for success, error, info, and warning messages. |
| offset | input | import("@angular/core").InputSignal&lt;UiToastOffset&gt; | Desktop offsets. Numeric values are in pixels. |
| mobileOffset | input | import("@angular/core").InputSignal&lt;UiToastOffset \| null&gt; | Separate offsets for viewports up to 639 pixels wide. |
| hotkey | input | import("@angular/core").InputSignal&lt;readonly string[]&gt; | Keyboard shortcut, defaulting to Alt+T. Pass an empty array to disable it. |
| progressBar | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Connects the shared clock only to entries in this channel. |
| collapsedOffset | input | import("@angular/core").InputSignal&lt;number&gt; | Visible strip of each card behind the top card in the collapsed stack, in pixels. |
| zIndex | input | import("@angular/core").InputSignal&lt;number&gt; | Fallback CSS portal stacking level for browsers without the native Popover API. |
| showClearAllButton | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Lets the user dismiss the entire expanded stack in one action. |
| theme | input | import("@angular/core").InputSignal&lt;"system" \| "light" \| "dark"&gt; | `system` inherits the application theme. An explicit value scopes the theme to this host. |
| dir | input | import("@angular/core").InputSignal&lt;"auto" \| "ltr" \| "rtl"&gt; | `auto` inherits direction from the original DOM, including dynamic RTL changes. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Localizable accessible name for the notification region. |
| closeLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for a card's close button. |
| clearAllLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Label for the button that dismisses the expanded stack. |
| fullTextLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Name of the scrollable region in a notification that exceeds the available height. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/sonner-examples.component.ts) for imports, state, and event handlers.

```html
<div class="flex w-full flex-wrap gap-2">
    <button uiButton variant="outline" (click)="success()">Success</button>
    <button uiButton variant="outline" (click)="promise()">Promise</button>
    <button uiButton variant="outline" (click)="clear()">Dismiss channel</button>
    <ui-sonner id="example-sonner" richColors closeButton position="bottom-right" />
</div>
```
