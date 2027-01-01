# Date Picker

Choose a date from a calendar attached to a field.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add date-picker` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add date-picker` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add date-picker` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add date-picker` | `bun install` |

Import from `@ui/components/date-picker`.

## Anatomy

- `ui-date-picker` → [`UiDatePickerComponent`](../../packages/ui/components/date-picker/date-picker.component.ts)
- `ui-date-time-range` → [`UiDateTimeRangeComponent`](../../packages/ui/components/date-picker/date-time-range.component.ts)

## API

### UiDatePickerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;UiCalendarSelection&gt; | The value shape follows the calendar mode. A separate `time` model keeps time zone offsets from shifting the date. |
| defaultValue | input | import("@angular/core").InputSignal&lt;UiCalendarSelection&gt; |  |
| mode | input | import("@angular/core").InputSignal&lt;UiCalendarMode&gt; |  |
| time | model | import("@angular/core").ModelSignal&lt;string&gt; |  |
| showTime | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| timeStep | input | import("@angular/core").InputSignal&lt;number&gt; | Time increment in seconds from midnight, including fractions. Native forms and Angular Forms validate it even when the portal is closed. Invalid or nonpositive steps default to 60 seconds. |
| timeName | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| open | model | import("@angular/core").ModelSignal&lt;boolean&gt; |  |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | An input to receive the touched status for the field. If implemented, the `Field` directive will automatically bind the touched status from the bound field to this input. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | An output to emit when the user finishes interacting with the control, marking the field as touched. Emit this in response to the native `blur` event (when focus leaves the control), not `focus`. The `Field` directive listens to this output to update the field's touched status, which blur-based rules such as `debounce('blur')` rely on. |
| dateSelect | output | import("@angular/core").OutputEmitterRef&lt;CalendarDate&gt; |  |
| editable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| clearable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| closeOnSelect | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; |  |
| parser | input | import("@angular/core").InputSignal&lt;UiDateParser&gt; |  |
| placeholder | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| invalidText | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; |  |
| calendarSize | input | import("@angular/core").InputSignal&lt;UiCalendarSize&gt; | Sets the calendar grid size. Without an explicit binding the modal layout uses large touch cells and the connected layout keeps the default grid. |
| captionLayout | input | import("@angular/core").InputSignal&lt;UiCalendarCaptionLayout&gt; |  |
| numberOfMonths | input | import("@angular/core").InputSignal&lt;number \| null&gt; |  |
| minValue | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| maxValue | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| startMonth | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| endMonth | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| defaultMonth | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| bookedDates | input | import("@angular/core").InputSignal&lt;readonly UiCalendarExternalDate[] \| null&gt; |  |
| isDateUnavailable | input | import("@angular/core").InputSignal&lt;((date: CalendarDate) =&gt; boolean) \| null&gt; |  |
| excludeDisabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| minSelection | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| maxSelection | input | import("@angular/core").InputSignal&lt;number \| null&gt; |  |
| fixedWeeks | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| showWeekNumbers | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| showOutsideDays | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| locale | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| timeZone | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| calendar | input | import("@angular/core").InputSignal&lt;CalendarIdentifier&gt; |  |
| firstDayOfWeek | input | import("@angular/core").InputSignal&lt;UiCalendarFirstDayOfWeek \| undefined&gt; |  |
| dir | input | import("@angular/core").InputSignal&lt;"ltr" \| "rtl" \| null&gt; |  |
| labels | input | import("@angular/core").InputSignal&lt;Partial&lt;UiCalendarLabels&gt;&gt; |  |
| presets | input | import("@angular/core").InputSignal&lt;readonly UiCalendarPreset[] \| null&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the disabled status for the field. If implemented, the `Field` directive will automatically bind the disabled status from the bound field to this input. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the readonly status for the field. If implemented, the `Field` directive will automatically bind the readonly status from the bound field to this input. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the invalid status for the field. If implemented, the `Field` directive will automatically bind the invalid status from the bound field to this input. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the required status for the field. If implemented, the `Field` directive will automatically bind the required status from the bound field to this input. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | An input to receive the name for the field. If implemented, the `Field` directive will automatically bind the name from the bound field to this input. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Names the editable input or the calendar button. The button includes the visible date or prompt once. Without an explicit name, it uses the form label when available. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| contentClass | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| presentation | input | import("@angular/core").InputSignal&lt;UiPanelPresentation \| undefined&gt; | Optional calendar presentation. Defaults to the nearest adaptive policy and keeps the native popover lifecycle when no policy is installed. |

### UiDateTimeRangeComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| timeZone | input | import("@angular/core").InputSignal&lt;string&gt; | An IANA identifier such as Europe/Berlin. |
| labels | input | import("@angular/core").InputSignal&lt;UiDateTimeRangeLabels&gt; | Required localized labels, including descriptions of time changes. |
| locale | input | import("@angular/core").InputSignal&lt;string&gt; | Calendar display locale, independent of the time zone. |
| dateOnly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Omit all time conversion and return ISO calendar dates when enabled. |
| start | model | import("@angular/core").ModelSignal&lt;CalendarDate \| null&gt; | First calendar day, including unfinished selections. |
| end | model | import("@angular/core").ModelSignal&lt;CalendarDate \| null&gt; | Last calendar day, inclusive in date-only mode. |
| startTime | model | import("@angular/core").ModelSignal&lt;string&gt; | Start clock reading without a time zone or offset. |
| endTime | model | import("@angular/core").ModelSignal&lt;string&gt; | End clock reading without a time zone or offset. |
| confirmed | output | import("@angular/core").OutputEmitterRef&lt;UiConfirmedRange&gt; | Fires only after the displayed review is accepted without intervening edits. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `Enter`, `Escape`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/date-picker-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid min-w-0 gap-8 md:grid-cols-2 xl:grid-cols-3">
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Date selection</h3>
        <ui-date-picker locale="en-US" [(value)]="single" aria-label="Meeting date" clearable />
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Range</h3>
        <ui-date-picker
            locale="en-US"
            mode="range"
            [(value)]="range"
            [defaultMonth]="month"
            aria-label="Travel dates"
            clearable
        />
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Date of birth</h3>
        <ui-date-picker
            locale="en-US"
            captionLayout="dropdown"
            [startMonth]="birthStart"
            [endMonth]="month"
            [maxValue]="month"
            placeholder="Date of birth"
            aria-label="Date of birth"
        />
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Keyboard input</h3>
        <ui-date-picker
            locale="en-US"
            editable
            clearable
            [defaultMonth]="month"
            placeholder="MM/DD/YYYY"
            aria-label="Manual date entry"
        />
        <p class="text-xs text-muted-foreground">
            For example, 09/23/2026. Press Enter to confirm.
        </p>
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Date and time</h3>
        <ui-date-picker
            locale="en-US"
            showTime
            time="10:30"
            [defaultMonth]="month"
            aria-label="Call date and time"
        />
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Natural language</h3>
        <ui-date-picker
            locale="en-US"
            editable
            [parser]="naturalParser"
            placeholder="Tomorrow or on Friday"
            aria-label="Natural language dates"
        />
        <p class="text-xs text-muted-foreground">
            The parser loads when you first confirm a text value.
        </p>
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Signal Forms</h3>
        <ui-date-picker
            locale="en-US"
            [formField]="signalForm.date"
            aria-label="Date in a signal form"
            clearable
        />
        <p class="text-xs text-muted-foreground">
            {{ signalForm.date().valid() ? 'Date selected' : 'A date is required' }}
        </p>
    </section>
    <section class="min-w-0 space-y-3">
        <h3 class="text-sm font-medium">Reactive Forms</h3>
        <ui-date-picker
            locale="en-US"
            [formControl]="control"
            aria-label="Date in a reactive form"
        />
        <button uiButton type="button" variant="outline" size="sm" (click)="control.reset()">
            Reset
        </button>
    </section>
    <section class="min-w-0 space-y-3" dir="rtl">
        <h3 class="text-sm font-medium">اختيار التاريخ</h3>
        <ui-date-picker
            locale="ar-SA"
            calendar="islamic-umalqura"
            dir="rtl"
            placeholder="اختر التاريخ"
            aria-label="التاريخ"
        />
    </section>
    <section class="min-w-0 space-y-3 md:col-span-2 xl:col-span-3">
        <h3 class="text-sm font-medium">Sizes</h3>
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            @for (size of sizes; track size) {
                <ui-date-picker
                    locale="en-US"
                    [size]="size"
                    [placeholder]="size"
                    [aria-label]="'Date, size ' + size"
                />
            }
        </div>
    </section>
    <section class="grid min-w-0 gap-3 md:col-span-2 xl:col-span-3">
        <h3 class="text-sm font-medium">Review a time range</h3>
        <p class="text-sm text-muted-foreground">
            The clock moves back on November 1 in New York. Choose which 1:30 AM to use.
        </p>
        <ui-date-time-range
            class="max-w-sm"
            [labels]="rangeLabels"
            timeZone="America/New_York"
            [start]="foldDay"
            [end]="foldDay"
            startTime="01:30"
            endTime="03:00"
            (confirmed)="confirmed.set($event)"
        />
        @if (confirmed(); as result) {
            <p class="break-all text-sm" role="status">
                Confirmed range: {{ result.start }} – {{ result.end }}
            </p>
        }
    </section>
</div>
```
