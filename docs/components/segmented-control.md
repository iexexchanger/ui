# Segmented Control

Pick a value from a compact row of options.

Import from `@ui/components/segmented-control`.

## Anatomy

- `ui-segmented-control` → [`UiSegmentedControlComponent`](../../packages/ui/components/segmented-control/segmented-control.component.ts)

## API

### UiSegmentedControlComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| options | input | import("@angular/core").InputSignal&lt;readonly UiSegmentedControlOption[]&gt; | List of options. |
| value | model | import("@angular/core").ModelSignal&lt;UiSegmentedControlValue \| null&gt; | Selected value, or `null` if nothing is selected. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Localized accessible name for the group. Callers can supply a more specific label that explains the choice. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Home`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/segmented-control-examples.component.ts) for imports, state, and event handlers.

```html
<ui-segmented-control
    ariaLabel="Verification mode"
    [options]="segmentedOptions"
    [(value)]="segmentedValue"
/>
```
