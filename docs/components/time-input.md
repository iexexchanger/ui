# Time Input

Enter a time in a native field with configurable limits and intervals.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add time-input` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add time-input` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add time-input` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add time-input` | `bun install` |

Import from `@ui/components/time-input`.

## Anatomy

- `input[uiTimeInput][type=time]` → [`UiTimeInputDirective`](../../packages/ui/components/time-input/time-input.directive.ts)

## API

### UiTimeInputDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom utility classes for the native field. Override the default size and padding without adding a wrapper. |
| uiSize | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Sets the field density independently of the native `size` attribute. Defaults to the nearest configured input size or `default`. For example, `uiSize="lg"` sets a 48 px height, while `[size]="30"` still sets the native width in characters and works with Angular Forms. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shorthand for marking an error with `invalid` or `[invalid]`. When enabled, sets `aria-invalid="true"` and applies error styles. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;UiInputAriaInvalid \| null \| undefined&gt; | Native ARIA state, including `grammar` and `spelling`. Preserves static attributes and `[aria-invalid]` bindings during initialization. Direct `[attr.aria-invalid]` updates made later survive clearing `invalid`. Use this input for repeated writes of the same value, since identical native writes are indistinguishable. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/time-input-examples.component.ts) for imports, state, and event handlers.

```html
<form class="grid w-full min-w-0 gap-4 text-sm">
    <label class="grid min-w-0 gap-2">
        Start time
        <input
            uiTimeInput
            type="time"
            name="startTime"
            min="08:00"
            max="18:00"
            step="900"
            value="09:30"
            required
            aria-describedby="time-input-start-help"
        />
    </label>
    <p id="time-input-start-help" dir="auto" class="text-muted-foreground">
        08:00 to 18:00 in 15-minute steps.
    </p>
    <label class="grid min-w-0 gap-2">
        Reminder
        <input uiTimeInput type="time" name="reminder" step="1" value="09:29:30" />
    </label>
    <button
        type="reset"
        class="justify-self-start text-primary underline underline-offset-4 pointer-coarse:min-h-11"
    >
        Reset times
    </button>
</form>
```
