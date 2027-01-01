# Rating

Display a score or let users submit a rating.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add rating` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add rating` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add rating` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add rating` | `bun install` |

Import from `@ui/components/rating`.

## Anatomy

- `ng-template[uiRatingOnIcon]` → [`UiRatingOnIconDirective`](../../packages/ui/components/rating/rating-icon.directive.ts)
- `ng-template[uiRatingOffIcon]` → [`UiRatingOffIconDirective`](../../packages/ui/components/rating/rating-icon.directive.ts)
- `ui-rating` → [`UiRatingComponent`](../../packages/ui/components/rating/rating.component.ts)

## API

### UiRatingComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom host classes. |
| value | model | import("@angular/core").ModelSignal&lt;number&gt; | Current rating. Supports `[value]`, `[(value)]`, and `formControlName`. |
| stars | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Number of stars. |
| size | input | import("@angular/core").InputSignal&lt;UiRatingSize&gt; | Control size. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the field is disabled. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the rating is read-only. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether a rating is required. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the current rating is invalid. |
| allowClear | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | By default, choosing the selected star keeps its value. Enable this option to clear the rating by clicking that star again or pressing Space while it has focus. |
| toneMode | input | import("@angular/core").InputSignal&lt;UiRatingToneMode&gt; | Active star colors. `default` always uses primary. `value` uses destructive for 1–2, warning for 3, and primary for 4 or higher. |
| dangerMax | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Highest rating that uses the red tone. |
| warningValue | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Rating that uses the warning tone. |
| name | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Radio group name. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for the group. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Home`, `Space`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/rating-examples.component.ts) for imports, state, and event handlers.

```html
<ui-rating ariaLabel="Support quality" toneMode="value" allowClear [(value)]="ratingValue" />
```
