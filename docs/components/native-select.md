# Native Select

Use the built-in browser picker in a native form.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add native-select` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add native-select` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add native-select` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add native-select` | `bun install` |

Import from `@ui/components/native-select`.

## Anatomy

- `select[uiNativeSelect]` → [`UiNativeSelectDirective`](../../packages/ui/components/native-select/native-select.directive.ts)

## API

### UiNativeSelectDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom utility classes for the native field. Override the default size and padding without adding a wrapper. |
| uiSize | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Sets the field density independently of the native `size` attribute. Defaults to the nearest configured input size or `default`. For example, `uiSize="lg"` sets a 48 px height, while `[size]="30"` still sets the native width in characters and works with Angular Forms. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shorthand for marking an error with `invalid` or `[invalid]`. When enabled, sets `aria-invalid="true"` and applies error styles. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;UiInputAriaInvalid \| null \| undefined&gt; | Native ARIA state, including `grammar` and `spelling`. Preserves static attributes and `[aria-invalid]` bindings during initialization. Direct `[attr.aria-invalid]` updates made later survive clearing `invalid`. Use this input for repeated writes of the same value, since identical native writes are indistinguishable. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/native-select-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 gap-4 text-sm">
    <label class="grid min-w-0 gap-2">
        Interface language
        <select uiNativeSelect [formField]="fields.language">
            <optgroup label="Available">
                <option value="en">English</option>
                <option value="fr">Français</option>
                <option value="ar">العربية</option>
            </optgroup>
            <option value="es" disabled>Español (coming soon)</option>
        </select>
    </label>
    <output class="text-muted-foreground">Locale: {{ preferences().language }}</output>
    <label class="grid min-w-0 gap-2">
        Export formats
        <select uiNativeSelect multiple size="3" uiSize="sm" name="exportFormat">
            <option value="csv" selected>CSV</option>
            <option value="json">JSON</option>
            <option value="pdf">PDF</option>
        </select>
    </label>
</div>
```
