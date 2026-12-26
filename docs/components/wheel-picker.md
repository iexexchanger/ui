# Wheel Picker

Select a value with native scrolling, a tap or arrow keys.

Import from `@ui/components/wheel-picker`.

## Anatomy

- `ui-wheel-picker` → [`UiWheelPickerComponent`](../../packages/ui/components/wheel-picker/wheel-picker.component.ts)

## API

### UiWheelPickerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| items | input | import("@angular/core").InputSignal&lt;readonly string[]&gt; | Unique labels in display order. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible wheel name. |
| value | model | import("@angular/core").ModelSignal&lt;string \| null&gt; | A missing selection has no successful native entry. |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | Optional native submission name. |
| disabled | input | import("@angular/core").InputSignal&lt;boolean&gt; | Locks touch, keyboard and native submission. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/wheel-picker-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 grid-cols-1 gap-3">
    <ui-wheel-picker label="Start time" [items]="times" [(value)]="time" />
    <output class="text-sm text-muted-foreground">Start time {{ time() }}</output>
</div>
```
