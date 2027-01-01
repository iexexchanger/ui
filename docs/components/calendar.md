# Calendar

Pick a date from a calendar grid.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add calendar` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add calendar` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add calendar` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add calendar` | `bun install` |

Import from `@ui/components/calendar`.

## Anatomy

- `ng-template[uiCalendarDay]` → [`UiCalendarDayDirective`](../../packages/ui/components/calendar/calendar-day.directive.ts)
- `ui-calendar` → [`UiCalendarComponent`](../../packages/ui/components/calendar/calendar.component.ts)

## API

### UiCalendarDayDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| ariaLabel | input | import("@angular/core").InputSignal&lt;UiCalendarDayAriaLabelFormatter \| null&gt; | Names custom day content for assistive technology. Without a formatter, the calendar uses the full localized date. |

### UiCalendarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;UiCalendarSelection&gt; | Single selection uses `CalendarDate \| null`, `multiple` uses an array, and `range` uses `{ start, end }`. An incomplete range has `end: null`. |
| mode | input | import("@angular/core").InputSignal&lt;UiCalendarMode&gt; |  |
| defaultValue | input | import("@angular/core").InputSignal&lt;string \| CalendarDate \| CalendarDate[] \| import("./calendar.types").UiCalendarRangeValue \| Date \| import("@internationalized/date").CalendarDateTime \| import("@internationalized/date").ZonedDateTime \| import("./calendar.types").UiCalendarStructDate \| readonly UiCalendarExternalDate[] \| null&gt; |  |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | An input to receive the touched status for the field. If implemented, the `Field` directive will automatically bind the touched status from the bound field to this input. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Signals the end of an interaction to Signal Forms without a CVA adapter. |
| dateSelect | output | import("@angular/core").OutputEmitterRef&lt;CalendarDate&gt; |  |
| month | model | import("@angular/core").ModelSignal&lt;CalendarDate \| null&gt; | `month` controls navigation independently of the selection. |
| defaultMonth | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| minValue | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| maxValue | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| startMonth | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| endMonth | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| numberOfMonths | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| pagedNavigation | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| hideNavigation | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| disableNavigation | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| minSelection | input | import("@angular/core").InputSignal&lt;number&gt; | `minSelection` and `maxSelection` limit the number of dates or nights in a range. `excludeDisabled` rejects ranges that cross an unavailable day. |
| maxSelection | input | import("@angular/core").InputSignal&lt;number \| null&gt; |  |
| excludeDisabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| bookedDates | input | import("@angular/core").InputSignal&lt;readonly UiCalendarExternalDate[] \| null&gt; |  |
| isDateUnavailable | input | import("@angular/core").InputSignal&lt;((date: CalendarDate) =&gt; boolean) \| null&gt; |  |
| showBookedIndicator | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| showOutsideDays | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| disableOutsideDays | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| fixedWeeks | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| showWeekNumbers | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| captionLayout | input | import("@angular/core").InputSignal&lt;UiCalendarCaptionLayout&gt; |  |
| reverseYears | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| buttonVariant | input | import("@angular/core").InputSignal&lt;UiButtonVariant&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiCalendarSize&gt; |  |
| locale | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| firstDayOfWeek | input | import("@angular/core").InputSignal&lt;UiCalendarFirstDayOfWeek \| undefined&gt; |  |
| dir | input | import("@angular/core").InputSignal&lt;"ltr" \| "rtl" \| null&gt; |  |
| calendar | input | import("@angular/core").InputSignal&lt;CalendarIdentifier&gt; |  |
| timeZone | input | import("@angular/core").InputSignal&lt;string \| null&gt; | An explicit `timeZone` keeps server and client dates aligned. Otherwise the first render uses UTC, and hydration resolves the browser's time zone. A `Date` in `defaultValue` retains its instant until the calendar can derive the local day. Set `todayValue` for deterministic tests and SSR. |
| todayValue | input | import("@angular/core").InputSignal&lt;UiCalendarExternalDate&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the disabled status for the field. If implemented, the `Field` directive will automatically bind the disabled status from the bound field to this input. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the readonly status for the field. If implemented, the `Field` directive will automatically bind the readonly status from the bound field to this input. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the invalid status for the field. If implemented, the `Field` directive will automatically bind the invalid status from the bound field to this input. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the required status for the field. If implemented, the `Field` directive will automatically bind the required status from the bound field to this input. |
| autoFocus | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| resetOnFormReset | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | The outer control owns reset in a composite field. RangeCalendar and DatePicker disable the nested grid's reset so its microtask cannot restore a value the form just cleared. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | An input to receive the name for the field. If implemented, the `Field` directive will automatically bind the name from the bound field to this input. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Optional accessible name for the group containing all visible months. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Space-separated hint IDs to announce alongside form feedback and the required hint. |
| labels | input | import("@angular/core").InputSignal&lt;Partial&lt;UiCalendarLabels&gt;&gt; |  |
| showPresets | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| presets | input | import("@angular/core").InputSignal&lt;readonly UiCalendarPreset[] \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Home`, `PageDown`, `PageUp`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/calendar-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 rounded-lg bg-background p-2 text-foreground">
    <div class="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] gap-8">
        <section class="min-w-0 space-y-3 col-span-full">
            <h3 class="text-sm font-medium">Calendar sizes</h3>
            <div class="flex min-w-0 flex-wrap items-start gap-6">
                @for (size of sizes; track size) {
                    <div class="min-w-0 max-w-full space-y-2">
                        <p class="text-xs text-muted-foreground">
                            {{
                                size === 'sm'
                                    ? 'Compact · 28 px'
                                    : size === 'lg'
                                      ? 'Large · 44 px'
                                      : 'Standard · 36 px'
                            }}
                        </p>
                        <ui-calendar
                            [size]="size"
                            [defaultMonth]="month"
                            locale="en-US"
                            [labels]="labels"
                            class="border"
                            [aria-label]="'Calendar size: ' + size"
                        />
                    </div>
                }
            </div>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Single date</h3>
            <ui-calendar
                [(value)]="single"
                [defaultMonth]="month"
                locale="en-US"
                [labels]="labels"
                class="border"
                aria-label="Single calendar"
            />
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Multiple dates</h3>
            <ui-calendar
                mode="multiple"
                [(value)]="multiple"
                [maxSelection]="3"
                [defaultMonth]="month"
                locale="en-US"
                [labels]="labels"
                class="border"
                aria-label="Multiple dates"
            />
            <p class="text-xs text-muted-foreground">Select up to three individual dates.</p>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Month, year and week numbers</h3>
            <ui-calendar
                captionLayout="dropdown"
                [defaultMonth]="month"
                showWeekNumbers
                locale="en-US"
                [labels]="labels"
                class="border"
                aria-label="Calendar with year selection"
            />
        </section>
        <section class="min-w-0 space-y-3 col-span-full">
            <h3 class="text-sm font-medium">Range across two months</h3>
            <ui-calendar
                mode="range"
                [(value)]="range"
                [numberOfMonths]="2"
                [defaultMonth]="month"
                locale="en-US"
                [labels]="labels"
                class="border"
                aria-label="Date range"
            />
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Unavailable dates</h3>
            <ui-calendar
                [defaultMonth]="month"
                [minValue]="month"
                [maxValue]="maximum"
                [isDateUnavailable]="weekend"
                [bookedDates]="booked"
                locale="en-US"
                [labels]="labels"
                class="border"
                aria-label="Booking calendar"
            />
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Presets</h3>
            <ui-calendar
                [defaultMonth]="month"
                [showPresets]="true"
                [presets]="presets"
                locale="en-US"
                [labels]="labels"
                class="border"
                aria-label="Calendar with presets"
            />
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Custom day cell</h3>
            <ui-calendar
                size="lg"
                [defaultMonth]="month"
                locale="en-US"
                [labels]="labels"
                class="border"
                aria-label="Daily prices"
            >
                <ng-template
                    uiCalendarDay
                    [ariaLabel]="formatPriceDayLabel"
                    let-date
                    let-cell="cell"
                >
                    <span class="flex flex-col items-center gap-0.5">
                        <span>{{ cell.dayLabel + ' ' }}</span>
                        <span class="text-[9px]">{{ price(date) }} ₽</span>
                    </span>
                </ng-template>
            </ui-calendar>
        </section>
        <section class="min-w-0 space-y-3" dir="rtl">
            <h3 class="text-sm font-medium">الهجري</h3>
            <ui-calendar
                calendar="islamic-umalqura"
                locale="ar-SA"
                dir="rtl"
                [defaultMonth]="month"
                class="border"
                aria-label="التقويم الهجري"
            />
        </section>
        <section class="min-w-0 space-y-3" dir="rtl">
            <h3 class="text-sm font-medium">تقویم فارسی</h3>
            <ui-calendar
                calendar="persian"
                locale="fa-IR"
                dir="rtl"
                captionLayout="dropdown"
                [defaultMonth]="month"
                class="border"
                aria-label="تقویم فارسی"
            />
        </section>
    </div>
    <button uiButton type="button" variant="outline" class="mt-6" (click)="dark.update(toggle)">
        Toggle calendar theme
    </button>
</div>
```
