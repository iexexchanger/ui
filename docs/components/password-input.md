# Password Input

Mask a password and let users reveal it briefly.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add password-input` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add password-input` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add password-input` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add password-input` | `bun install` |

Import from `@ui/components/password-input`.

## Anatomy

- `ui-password-input` → [`UiPasswordInputComponent`](../../packages/ui/components/password-input/password-input.component.ts)

## API

### UiPasswordInputComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Forwards the accessible name to the native input. Naming the wrapper alone leaves the field unnamed for assistive technology. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Associates the field with a visible label by ID. The existing `id` input also supports an external `label[for]`. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Links instructions and errors to the focusable input, preserving multiple IDs as a space-separated list. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Allows selection and copying while preventing edits and clearing. Revealing the password remains available because it leaves the value unchanged. |
| value | model | import("@angular/core").ModelSignal&lt;string&gt; | Current field value. |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Synchronizes touched state when the interaction actually ends. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | An output to emit when the user finishes interacting with the control, marking the field as touched. Emit this in response to the native `blur` event (when focus leaves the control), not `focus`. The `Field` directive listens to this output to update the field's touched status, which blur-based rules such as `debounce('blur')` rely on. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the required status for the field. If implemented, the `Field` directive will automatically bind the required status from the bound field to this input. |
| size | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Shared Input size for the field, clear button, and visibility toggle. The default field is 40 px tall with even spacing around actions. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit ID for the native input. |
| placeholder | input | import("@angular/core").InputSignal&lt;string&gt; | Placeholder text for the password field. |
| name | input | import("@angular/core").InputSignalWithTransform&lt;string, unknown&gt; | Name of the password input. |
| autocomplete | input | import("@angular/core").InputSignal&lt;string&gt; | Native autocomplete hint. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the field is disabled. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the field is invalid. |
| feedback | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows the strength meter panel. Off by default. |
| toggleMask | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows the password visibility toggle. Off by default. |
| clearable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows the clear button. Off by default. |
| inputClass | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Additional classes for the input itself. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/password-input-examples.component.ts) for imports, state, and event handlers.

```html
<ui-password-input
    placeholder="API secret"
    aria-label="API secret"
    value="strong-passphrase-22"
    feedback
    toggleMask
    clearable
/>
```
