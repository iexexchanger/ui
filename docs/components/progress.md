# Progress

Show how much of a task is complete.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add progress` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add progress` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add progress` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add progress` | `bun install` |

Import from `@ui/components/progress`.

## Anatomy

- `ui-progress` → [`UiProgressComponent`](../../packages/ui/components/progress/progress.component.ts)

## API

### UiProgressComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignalWithTransform&lt;number \| null, unknown&gt; | Current progress value.  For example, `value = 40` and `max = 100` produce 40%. |
| max | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Maximum progress value. |
| percent | input | import("@angular/core").InputSignalWithTransform&lt;number \| null, unknown&gt; | Progress supplied directly as a percentage.  Takes precedence over `value / max`. |
| bufferValue | input | import("@angular/core").InputSignalWithTransform&lt;number \| null, unknown&gt; | Amount buffered so far.  For example, `value = 40` and `bufferValue = 70`. |
| bufferPercent | input | import("@angular/core").InputSignalWithTransform&lt;number \| null, unknown&gt; | Buffer progress supplied directly as a percentage.  Takes precedence over `bufferValue / max`. |
| size | input | import("@angular/core").InputSignal&lt;UiProgressSize&gt; | Size of the progress bar. |
| tone | input | import("@angular/core").InputSignal&lt;UiProgressTone&gt; | Progress bar color. |
| variant | input | import("@angular/core").InputSignal&lt;UiProgressVariant&gt; | Visual style of the progress bar. |
| orientation | input | import("@angular/core").InputSignal&lt;UiProgressOrientation&gt; | Orientation of the progress bar. |
| radius | input | import("@angular/core").InputSignal&lt;UiProgressRadius&gt; | Corner radius of the progress bar. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Text used for both `aria-label` and the visible label. |
| labelPosition | input | import("@angular/core").InputSignal&lt;UiProgressLabelPosition&gt; | Placement of the label and value. |
| showLabel | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to show the visible label. |
| showValue | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to display the progress value. |
| striped | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to show stripes. |
| animated | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to animate the stripes. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the progress bar is disabled. |
| valueFormatter | input | import("@angular/core").InputSignal&lt;UiProgressValueFormatter \| null&gt; | Custom formatter for the progress value. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/progress-examples.component.ts) for imports, state, and event handlers.

```html
<ui-progress label="Build progress" [value]="64" showValue />
<ui-progress label="Upload buffer" [value]="38" [bufferValue]="78" tone="info" showValue />
<ui-progress label="Waiting" tone="warning" />
```
