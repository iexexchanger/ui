# Date Picker

Date Picker combines Calendar, Popover, and Button or Input Group in Angular, following [shadcn/ui Date Picker](https://ui.shadcn.com/docs/components/base/date-picker). Like the upstream version, it composes existing components and shares Calendar’s date engine. Its Base Nova styling matches Calendar and iEX UI form fields.

```html
<ui-date-picker [(value)]="date" locale="ru-RU" timeZone="Asia/Dubai" aria-label="Meeting date" clearable />
<ui-date-picker mode="range" [(value)]="trip" aria-label="Travel dates" />
<ui-date-picker mode="multiple" [(value)]="days" aria-label="Select multiple days" />
<ui-date-picker editable placeholder="DD.MM.YYYY" aria-label="Enter a date" />
```

`UiCalendarSelection` and the selection modes match Calendar. Date Picker supports `defaultValue`, `[(open)]`, CVA, `ngModel`, Reactive Forms, Signal Forms `[formField]`, `uiFormControl`, `readonly`, `disabled`, `required`, `invalid`, `touched`, `id`, `name`, `aria-label`, and `aria-describedby`. `name` submits ISO dates without a UTC offset. An incomplete required range fails native validation.

`size` follows Input sizing in pixels, with xs 28, sm 32, default/md 40, lg 48, and xl 56. `calendarSize` controls day cells independently. Configure `captionLayout`, `numberOfMonths` (2 by default in range mode), date and month limits, bookedDates, unavailable days, minSelection/maxSelection, excludeDisabled, weeks, calendar systems, RTL, and custom `uiCalendarDay` content.

With `[formField]`, Signal Forms derives the native name from the field path. Angular disallows `name`, `[name]`, and `[attr.name]` alongside the directive. Native and CVA bindings retain explicit names, including an empty string.

Date Picker loads grid and navigation code on first open. Until then it displays the value and participates in forms without creating a grid. Projected `uiCalendarDay` templates preserve `ariaLabel` for custom day content. Moving to another field during loading prevents the picker from taking focus back.

The active day receives focus on open. Single selection closes the panel immediately, range selection after the second endpoint, and multiple selection leaves it open. Override this with `closeOnSelect`. With `showTime` the panel stays open until Done by default. `[(time)]` stores `HH:mm` separately from the date. `timeName` includes it in FormData, and `timeStep` sets the native time input step in seconds. CalendarDate stores only the calendar day.

## Manual entry and custom parsing

`editable` applies to single selection. The built-in parser accepts ISO `YYYY-MM-DD` and numeric dates in the locale’s field order, including local digits. It rejects February 31 without rolling into March. Numeric entry uses the Gregorian calendar independently of the display calendar. Invalid input preserves the previous selection and associates the error with the actual input.

Enter or blur commits the text. Escape discards the draft. An external write, clearing, switching to readonly or disabled, or destruction cancels pending parsing. `resource` accepts only the latest result. Cancellation releases AbortSignal and PendingTasks in Angular 22.

```typescript
import { parseNaturalDate } from '@ui/components/date-picker';
readonly naturalParser = parseNaturalDate;
```

```html
<ui-date-picker editable [parser]="naturalParser" placeholder="Tomorrow or Friday" aria-label="Date" />
```

`parseNaturalDate` loads the selected locale’s dictionary through a dedicated `chrono-node` entry point on the first natural language parse. Numeric input and requests canceled in advance skip the dictionary. The registry includes this dependency by default. For numeric input only, set `"naturalDates": false` in `iex-ui.config.json` before adding Date Picker. That installation omits the parser file, its re-export and the dependency on `chrono-node`. Supported languages are ru, en, de, fr, es, and ja, with English as the fallback. A custom `UiDateParser` receives the text and `{ locale, timeZone, referenceDate, signal }` and returns `CalendarDate | null` directly or in a Promise. A null result or request failure displays `invalidText`.

The default is `timeZone="UTC"`. Specify a time zone for dates tied to a particular location. Try the examples at `/forms#date-picker-examples`.
