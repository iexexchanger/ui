# Slider

Adjust a numeric value by moving a handle along a scale.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add slider` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add slider` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add slider` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add slider` | `bun install` |

Import from `@ui/components/slider`.

## Anatomy

- `input[uiSlider][type=range]` → [`UiSliderDirective`](../../packages/ui/components/slider/slider.directive.ts)

## API

### UiSliderDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| orientation | input | import("@angular/core").InputSignal&lt;UiSliderOrientation&gt; | Updates the axis and accessible description without replacing the focused input. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom utility classes for the native field. Override the default size and padding without adding a wrapper. |
| uiSize | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Sets the field density independently of the native `size` attribute. Defaults to the nearest configured input size or `default`. For example, `uiSize="lg"` sets a 48 px height, while `[size]="30"` still sets the native width in characters and works with Angular Forms. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shorthand for marking an error with `invalid` or `[invalid]`. When enabled, sets `aria-invalid="true"` and applies error styles. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;UiInputAriaInvalid \| null \| undefined&gt; | Native ARIA state, including `grammar` and `spelling`. Preserves static attributes and `[aria-invalid]` bindings during initialization. Direct `[attr.aria-invalid]` updates made later survive clearing `invalid`. Use this input for repeated writes of the same value, since identical native writes are indistinguishable. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/slider-examples.component.ts) for imports, state, and event handlers.

```html
<div class="flex w-full min-w-0 items-center gap-4 text-sm">
    <div class="grid min-w-0 flex-1 gap-2">
        <label class="grid min-w-0 gap-1">
            Volume
            <input uiSlider type="range" min="0" max="100" step="1" [formControl]="volume" />
        </label>
        <output class="text-muted-foreground tabular-nums">Saved: {{ saved() }}%</output>
        <label class="grid min-w-0 gap-1">
            Balance
            <input uiSlider type="range" min="-10" max="10" step="1" value="0" disabled />
        </label>
    </div>
    <label class="flex flex-col items-center gap-1">
        Gain
        <input uiSlider type="range" orientation="vertical" min="0" max="10" value="6" />
    </label>
</div>
```
