# Clipboard

Copy text to the system clipboard.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add clipboard` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add clipboard` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add clipboard` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add clipboard` | `bun install` |

Import from `@ui/components/clipboard`.

## Anatomy

- `ui-clipboard` → [`UiClipboardComponent`](../../packages/ui/components/clipboard/clipboard.component.ts)

## API

### UiClipboardComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | Text to copy. |
| displayValue | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Text beside the button. Defaults to `value`. |
| variant | input | import("@angular/core").InputSignal&lt;UiClipboardVariant&gt; | Display variant. |
| size | input | import("@angular/core").InputSignal&lt;UiClipboardSize&gt; | Control size. |
| showText | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to show text beside the button. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables the button. |
| resetDelay | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | How long to show success or failure before returning to idle. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible label while idle. |
| copiedLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Message shown after a successful copy. |
| errorLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Message shown when copying fails. |
| title | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Button title. |
| copyIcon | input | import("@angular/core").InputSignal&lt;UiIcon&gt; | Copy icon. |
| successIcon | input | import("@angular/core").InputSignal&lt;UiIcon&gt; | Success icon. |
| errorIcon | input | import("@angular/core").InputSignal&lt;UiIcon&gt; | Error icon. |
| copied | output | import("@angular/core").OutputEmitterRef&lt;UiClipboardCopiedEvent&gt; | Emits the result of the copy attempt. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/clipboard-examples.component.ts) for imports, state, and event handlers.

```html
<div class="example-row">
    <code class="rounded-md bg-muted px-2 py-1 text-sm">iex add button</code>
    <ui-clipboard value="iex add button" variant="button" showText />
</div>
```
