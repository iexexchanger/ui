# Calendar

An Angular calendar based on [shadcn/ui Base Nova](https://ui.shadcn.com/docs/components/base/calendar) with date arithmetic from `@internationalized/date`. The reference design uses 28 px cells, 8 px padding, a neutral range, and highlighted endpoints. See [calendar.tsx](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/calendar.tsx) for the original styles.

```typescript
readonly date = signal<UiCalendarSelection>(new CalendarDate(2026, 9, 9));
```

```html
<ui-calendar [(value)]="date" locale="ru-RU" timeZone="Asia/Dubai" class="rounded-lg border" />
<ui-calendar mode="range" [(value)]="range" [numberOfMonths]="2" />
<ui-calendar mode="multiple" [(value)]="dates" [maxSelection]="5" />
```

## Values and forms

`UiCalendarSelection` supports `CalendarDate | null`, `CalendarDate[]`, and `{ start: CalendarDate | null; end: CalendarDate | null }`. Choose the shape with `mode`, using `single`, `multiple`, or `range`. An incomplete range has `end: null`. These are calendar dates, so changing time zones preserves the selected day.

Use `[(value)]`, `defaultValue`, CVA, Reactive Forms, `ngModel`, Signal Forms `[formField]`, or `uiFormControl`. External values override defaults. CVA writes do not echo changes. Form state includes `disabled`, `readonly`, `invalid`, `required`, and `touched`. Set `name` to submit each selected ISO date in FormData. Standalone calendars support native reset. Reset Angular forms through their own API.

Set `aria-label` and `aria-describedby` on Calendar to name the group and reference any instructions. A required calendar adds a localized hint to those descriptions. A read-only calendar exposes that state on every month grid and still allows date navigation.

Import `UiRangeCalendarComponent` from `@ui/components/range-calendar` for a `UiRangeCalendarRange | null` value. Use `captionLayout`, `defaultMonth`, and `showWeekNumbers` to configure the grid.

With `[formField]`, Signal Forms supplies the native name from the field path. Angular disallows `name`, `[name]`, and `[attr.name]` alongside the directive. Native and CVA bindings preserve explicit names, including an empty string.

## Navigation and limits

- `month` and `monthChange` control the visible month independently of selection. Picking a day in the second grid preserves the visible months.
- Set `numberOfMonths` from 1 to 12. Configure paging and navigation with `pagedNavigation`, `hideNavigation`, and `disableNavigation`.
- `captionLayout` accepts `label`, `dropdown`, `dropdown-months`, and `dropdown-years`. Use `reverseYears` to reverse the year order.
- `minValue` and `maxValue` limit selection. `startMonth` and `endMonth` limit navigation.
- Mark bookings and unavailable dates with `bookedDates` and `isDateUnavailable(date)`. Use `disableOutsideDays`, `showOutsideDays`, and `showBookedIndicator` to control adjacent dates and booking indicators.
- `minSelection` and `maxSelection` limit the number of individual dates or range length **in nights**. These names avoid conflicts with typed Signal Forms constraints.
- `excludeDisabled` resets an incomplete range that crosses a disabled date.
- Configure the grid with `fixedWeeks`, `showWeekNumbers`, and `firstDayOfWeek`. Localize it with `locale`, `dir`, and `labels`.

`calendar` accepts a calendar system from `@internationalized/date`, including Gregorian, Persian, and Islamic calendars. Set `timeZone` explicitly to keep the same day on the server and client. Otherwise, the first render uses UTC and the browser’s time zone takes over after hydration. Set `todayValue` for a predictable current date in SSR and tests.

## Content and accessibility

For `size`, choose `sm` for 28 px cells, `default` or `md` for 36 px, or `lg` for 44 px. The larger default makes dates easier to select. Opt into compact sizing explicitly. Outer padding is 12 px. Override `--cell-size` for custom dimensions. Months wrap within the container on narrow screens.

When a month is narrower than 12 rem, the title has its own row and weekday headings use the locale’s narrow forms. The full names remain available through ARIA and tooltips. If the dates no longer fit side by side, scroll the grid horizontally. Keyboard navigation brings the focused day into view. The month title and navigation buttons stay in place.

```html
<ui-calendar size="lg">
    <ng-template uiCalendarDay let-date let-cell="cell">
        <span>{{ date.day }}</span>
        <small>{{ prices[date.toString()] }}</small>
    </ng-template>
</ui-calendar>
```

A day template changes the contents while preserving the button, roles, state, and keyboard controls. Use `showPresets` with `presets` for quick date choices and `[uiCalendarFooter]` for extra content. `(dateSelect)` emits the confirmed date.

All grids share one tab stop. Arrow keys move between available days. Home and End go to the edges of the week. Page Up and Page Down move by month, or by year with Shift. RTL reverses the horizontal arrows. Navigation buttons have accessible names, and the calendar respects reduced motion. In wider grids, locales with long weekday abbreviations also use the narrow forms.

See `/forms#calendar-examples` for examples. The Angular API does not forward arbitrary React DayPicker props.
