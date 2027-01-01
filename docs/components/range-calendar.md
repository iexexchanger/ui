# Range Calendar

Pick a start and end date on a calendar grid.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add range-calendar` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add range-calendar` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add range-calendar` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add range-calendar` | `bun install` |

Import from `@ui/components/range-calendar`.

## Anatomy

- `ui-range-calendar` → [`UiRangeCalendarComponent`](../../packages/ui/components/range-calendar/range-calendar.component.ts)

## API

### UiRangeCalendarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;UiRangeCalendarRange \| null&gt; | The value is the only required property in this contract. A component that wants to integrate with the `Field` directive via this contract, *must* provide a `model()` that will be kept in sync with the value of the bound `FieldTree`. |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | An input to receive the touched status for the field. If implemented, the `Field` directive will automatically bind the touched status from the bound field to this input. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | An output to emit when the user finishes interacting with the control, marking the field as touched. Emit this in response to the native `blur` event (when focus leaves the control), not `focus`. The `Field` directive listens to this output to update the field's touched status, which blur-based rules such as `debounce('blur')` rely on. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | An input to receive the name for the field. If implemented, the `Field` directive will automatically bind the name from the bound field to this input. |
| dir | input | import("@angular/core").InputSignal&lt;"ltr" \| "rtl" \| null&gt; |  |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| numberOfMonths | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| firstDayOfWeek | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| disableDaysOutsideCurrentView | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| fixedWeeks | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| minValue | input | import("@angular/core").InputSignal&lt;CalendarDate \| null&gt; |  |
| maxValue | input | import("@angular/core").InputSignal&lt;CalendarDate \| null&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the disabled status for the field. If implemented, the `Field` directive will automatically bind the disabled status from the bound field to this input. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the readonly status for the field. If implemented, the `Field` directive will automatically bind the readonly status from the bound field to this input. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the required status for the field. If implemented, the `Field` directive will automatically bind the required status from the bound field to this input. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the invalid status for the field. If implemented, the `Field` directive will automatically bind the invalid status from the bound field to this input. |
| isDateUnavailable | input | import("@angular/core").InputSignal&lt;((date: CalendarDate) =&gt; boolean) \| null&gt; |  |
| timeZone | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| locale | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Passes the localized range name to the nested Calendar's accessible group. Override it to identify the dates' purpose in the form. |
| calendar | input | import("@angular/core").InputSignal&lt;CalendarIdentifier&gt; |  |
| captionLayout | input | import("@angular/core").InputSignal&lt;UiCalendarCaptionLayout&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiCalendarSize&gt; |  |
| showWeekNumbers | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| bookedDates | input | import("@angular/core").InputSignal&lt;readonly UiCalendarExternalDate[]&gt; |  |
| minSelection | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| maxSelection | input | import("@angular/core").InputSignal&lt;number \| null&gt; |  |
| excludeDisabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| defaultMonth | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| startMonth | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| endMonth | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| autoFocus | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| pagedNavigation | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| labels | input | import("@angular/core").InputSignal&lt;Partial&lt;UiCalendarLabels&gt;&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/range-calendar-examples.component.ts) for imports, state, and event handlers.

```html
<ui-range-calendar ariaLabel="Demo range" [numberOfMonths]="2" [(value)]="rangeValue" />
```
