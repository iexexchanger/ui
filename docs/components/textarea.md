# Textarea

Edit multiple lines of text in a native field.

Import from `@ui/components/textarea`.

## Anatomy

- `textarea[uiTextarea]` → [`UiTextareaDirective`](../../packages/ui/components/textarea/textarea.directive.ts)

## API

### UiTextareaDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Merges custom classes with the defaults through an input signal. Class changes also trigger height measurement because fonts and padding can change even if the text and width stay the same. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Visual and semantic invalid state.  Controls `aria-invalid` and the error styles for the border and focus ring. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;boolean \| "true" \| "false" \| "grammar" \| "spelling" \| null \| undefined&gt; | Native error state, including `grammar` and `spelling`. An explicit `null` removes the attribute. With `undefined`, the caller retains control. A direct `attr.aria-invalid` binding can update the DOM independently. Use this input for dynamic overrides alongside `invalid`, since native writes that match the override are indistinguishable from directive writes. |
| autosize | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enables automatic height adjustment for the textarea.  Off by default to preserve the standard iEX UI textarea behavior. |
| autosizeMinRows | input | import("@angular/core").InputSignalWithTransform&lt;number \| null, unknown&gt; | Minimum row count when automatic sizing is enabled.  Defaults to the current CSS minimum height. |
| autosizeMaxRows | input | import("@angular/core").InputSignalWithTransform&lt;number \| null, unknown&gt; | Maximum row count when automatic sizing is enabled.  If omitted, the textarea can grow without an upper limit. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/textarea-examples.component.ts) for imports, state, and event handlers.

```html
<textarea
    uiTextarea
    autosize
    [autosizeMinRows]="3"
    [autosizeMaxRows]="6"
    placeholder="Internal comment"
    aria-label="Internal comment"
>
Manual verification finished.</textarea>
```
