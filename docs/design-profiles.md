# Task profiles and visual roles

Use a task profile to change the size of controls in one part of a page. A dense filter
bar and a touch-friendly editor can share the same theme and components. Add visual roles
separately when you need consistent headings, amounts, statuses and surfaces.

## Set up the controls

Run these commands from the Angular workspace root. Skip the first if the
[CLI is installed locally](installation-and-contracts.md#install-from-npm).
Skip `init` if you already have `iex-ui.config.json`, including after a one-off setup.

```sh
npm install --save-dev @iexexchanger/ui-cli
npm exec -- iex-ui init
```

For the filter bar below, add the three controls and install their dependencies.
If your controls are already installed, you can apply a task profile directly.

```sh
npm exec -- iex-ui add input date-picker button --save-base
npm install
```

Add these classes to the standalone component's `imports` array.

```ts
import { UiButtonComponent } from '@ui/components/button';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import { UiInputDirective } from '@ui/components/input';
```

## Choose a local scale

The [foundation stylesheet](../packages/ui/styles/foundation.css) already contains the task, control row, hit area, and reduced motion rules. Apply a task to any container. Change the attribute on the existing element to preserve focus and drafts.

| `data-ui-task` | Default button | Default input and aligned button | Suggested use              |
| -------------- | -------------- | -------------------------------- | -------------------------- |
| `operator`     | 28 px          | 36 px                            | Dense lists and filters    |
| `account`      | 32 px          | 40 px                            | General forms and settings |
| `touch`        | 44 px          | 44 px                            | Touchscreen input          |

These sizes assume a 16 px root font. A nested profile resets the scale for its own subtree. Explicit `data-ui-density="compact"` or `data-ui-density="comfortable"` on the same element takes precedence over task sizing. Brand colors and typefaces remain independent.

```html
<section data-ui-task="operator">
    <form data-ui-control-row aria-label="Filters" class="flex flex-wrap items-center gap-2">
        <input #query uiInput type="search" aria-label="Find a record" />
        <ui-date-picker aria-label="Record date" />
        <button uiButton type="reset" variant="outline">Clear</button>
    </form>
    <button uiButton type="button" (click)="query.focus()">Focus search</button>
</section>
```

Enter a query and choose a date. On the same section, switch `data-ui-task` from
`operator` to `touch`. Both values should stay in place. The Clear button should match
the field height in each profile and reset both fields when pressed.

Place `data-ui-control-row` on the immediate container of default-size buttons and fields. It aligns their heights while leaving explicit size variants and the outer button unchanged. Put `data-ui-hit-area` on a small icon button to reserve a 2.75rem target in the layout. The `--ui-hit-area` override has a 24 px lower bound. Give the button an accessible name even if the icon is missing.

## Add visual roles

The CLI copies [design.css](../packages/ui/styles/design.css) with the base styles.
Open the stylesheet named by `tailwind.css` in `iex-ui.config.json` (typically
`src/tailwind.css`). Add the second import after the existing foundation import,
before any `@source` rules. Resolve both paths relative to the stylesheet.

```css
@import './ui/styles/foundation.css';
@import './ui/styles/design.css';
```

```html
<section data-ui-task="account" data-ui-surface="panel">
    <h2 data-ui-type="section">Recent activity</h2>
    <bdi data-ui-type="identifier">INV-1045</bdi>
    <time data-ui-type="timestamp" datetime="2026-06-15">June 15</time>
    <bdi data-ui-type="amount" dir="ltr">−375.10</bdi>
    <span data-ui-type="unit">USD</span>
    <span data-ui-status="failed">Failed</span>
</section>
```

- Set panel padding, field gaps, section spacing, and menu insets with `--ui-space-panel`, `--ui-space-field`, `--ui-space-section`, and `--ui-space-menu`. Apply the gap and inset variables in your layout rules. Override them on an individual panel to keep the rest of the page unchanged.
- Use `data-ui-surface` values `canvas`, `panel`, `floating`, and `modal` to distinguish the page, grouped controls, popovers, and dialogs. Floating and modal surfaces retain their borders when shadows are disabled. The roles style existing elements. Use the overlay components for focus, keyboard handling, and dismissal.
- Other `data-ui-type` values include `title`, `label`, and `hint`. Amounts use tabular digits and reserve 12ch by default. Set `--ui-amount-width` to fit the longest formatted value, including its sign. Keep units separate and use `bdi` to isolate numbers and identifiers in mixed writing directions.
- Pair each status with a localized label. `pending`, `complete`, `blocked`, and `failed` use dashed, solid, dotted, and double borders. Express selection with the control’s own pressed or selected state. In forced colors the foundation provides system-color outlines for focus, selected rows, handles, and chart markers.
- Keep one primary action visible. Use secondary or outline buttons for alternatives, ghost buttons for utilities, and an alert dialog to confirm a destructive action. Move lower-priority commands into `ui-toolbar-overflow` when the available width shrinks.

## Control motion

Use `data-ui-transition` with `disclosure`, `dismissal`, `feedback`, or `view`. The default transition affects only opacity. Choose other properties with `--ui-motion-properties` and tune individual roles with variables such as `--ui-motion-feedback-duration` and `--ui-motion-feedback-easing`. For example, apply the following rule to an element with `class="record" data-ui-transition="feedback"`.

```css
.record {
    --ui-motion-properties: background-color, border-color;
    --ui-motion-feedback-duration: 100ms;
    --ui-motion-feedback-easing: ease-in-out;
}
```

Update application state when the action runs. CSS handles reversal if the next action interrupts the transition. Both `data-ui-motion="reduced"` and the system's reduced motion preference remove the timing and delay on these roles. A transition event may never fire.

## Compare profiles in the showcase

Open `/design-showcase` in the iEX UI showcase. Select a record, edit the display name, and switch between **Operator**, **Account** and **Touch**. The same controls keep their values and selection. Choose **Custom** to preview your own name and logo. The preview starts with the iEX UI mark and falls back to Georgia when the custom heading font is unavailable. It displays a local image at wordmark and favicon sizes, accepts PNG, JPEG or WebP files up to 2 MiB and releases the image URL when you replace it, reset it or leave the page.

Try a 320 px viewport with the text enlarged to 200%. The compact header keeps the menu, search, repository and theme actions in reach. The preview reduces panel insets as space runs out. If an amount and currency no longer fit together, the unit moves to the next line and the signed value stays intact.
