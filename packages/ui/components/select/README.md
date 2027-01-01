# Select

An Angular select with [shadcn/ui Base Nova](https://ui.shadcn.com/docs/components/base/select) styling and [Base UI Select](https://base-ui.com/react/components/select) behavior. See the official [select.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/select.tsx) source and `LICENSE.upstream.md` for the design license.

```html
<label uiLabel for="currency">Currency</label>
<ui-select [(value)]="currency" name="currency" required>
    <ui-select-trigger id="currency">
        <ui-select-value placeholder="Choose a currency" />
    </ui-select-trigger>
    <ui-select-content>
        <ui-select-group>
            <ui-select-label>Major currencies</ui-select-label>
            <ui-select-item value="USD">US dollar</ui-select-item>
            <ui-select-item value="EUR">Euro</ui-select-item>
        </ui-select-group>
    </ui-select-content>
</ui-select>
```

## Sizing and styling

The trigger follows the iEX UI field scale of `xs` 28, `sm` 32, `default`/`md` 40, `lg` 48, and `xl` 56 px. The 40 px default matches other iEX UI fields. The compact `sm` trigger matches a regular Button. The trailing selection indicator, border, and corners follow Base Nova. The default list has roomier spacing. Use density="compact" for the original spacing. Font Awesome glyphs use a smaller optical size.

On Trigger, `class` styles the wrapper and sets its width. `buttonClass` styles the actual button. On Content and Item, `class` applies to the panel and button respectively. To cap the panel height, use `class="max-h-64"`. Pass `id`, `aria-label`, `aria-labelledby`, and `aria-describedby` to Trigger to set them on the actual button.

| Density on the Select root | Row height | Panel padding | Gap |
| --- | --- | --- | --- |
| compact | 28 px | 4 px | 0 px |
| default (initial) | 36 px | 6 px | 2 px |
| comfortable | 44 px | 8 px | 4 px |

List density and trigger size are independent. The arrow rotates on open. Reduced motion disables the transition. The examples cover all three densities.

## First open

Select loads the panel renderer and virtual viewport on first open. The trigger, selected label, form values, and projected options remain available before the download. To avoid creating thousands of projected components up front, pass the data through `[items]` and enable `virtualScroll`.

During loading, Escape, an outside press, or moving focus to another field cancels the open request. The completed download cannot reopen a canceled panel. Subsequent opens reuse the loaded code. If the download fails, Select announces the error and asks the user to refresh the page. Override the messages with the `ui.selectContent.loading` and `ui.selectContent.loadError` keys in `provideUiLocale`.

## Placement and transitions

By default, `alignItemWithTrigger=true` aligns the selected item's text with the trigger text. This mode opens without scaling. Touch input, an active search field, or limited space switches the list to standard placement.

Set `[alignItemWithTrigger]="false"` for standard placement. Options include `side` (`top`, `bottom`, `left`, `right`, `inline-start`, `inline-end`), `align` (`start`, `center`, `end`), `sideOffset=4`, `alignOffset=0`, and `collisionPadding=8`. The portal inherits the theme and RTL direction. The panel stays within the viewport and tracks the anchor size.

Standard opening and closing transitions take 100 ms. `prefers-reduced-motion` disables motion. The panel becomes inert immediately on close and stays mounted through the exit transition. Reopening cancels portal removal. The search query resets on the next opening, keeping the filtered list at its current height during exit.

`modal=true` intercepts outside presses with a transparent backdrop. Mouse and keyboard interaction also lock document scrolling. Touch users can still scroll the page. `[modal]="false"` keeps the page interactive.

Scroll arrows appear only when more options are available in that direction. Each arrow is centered in a strip whose height follows list density. At the default font size, the strip is 30 px high for compact lists, 34 px for default lists, and 36 px for comfortable lists. Move the pointer over an arrow to scroll, or swipe the list on a touch screen. An arrow moving under a stationary pointer during a resize does not start scrolling. The arrows add no tab stops.

Use `ui-select-scroll-up-button` and `ui-select-scroll-down-button` inside Content to customize the arrows. Keyboard navigation accounts for each control's height. If there is too little room for a full row between the arrows, both disappear. Gesture, wheel, and keyboard scrolling remain available. In virtual mode, the panel uses the full available height with edge padding when neither side of the trigger has room for the search field and one row.

Projected options wrap long labels, including unbroken text. If you resize an adaptive drawer, a visible highlight stays in view without moving focus away from the resize button. Scroll to a different part of the list and resizing preserves that reading position.

Long lists scroll inside a panel constrained to the available viewport height. A list of 300 items therefore does not stretch the page to fit all rows. Standard mode creates every Item. `virtualScroll` creates the visible rows plus a buffer. The virtual viewport is capped at `20rem` (up to 320 px with a 16 px root font) and shrinks as needed. Search and panel padding take additional space.

## Selection and forms

The value type is `string | string[] | null`. Set `multiple` for an array. In single-select mode, `null` and an empty string both clear the selection and show the placeholder. Use string IDs for domain objects. The iEX UI Angular contract accepts string values in place of React's generic object API.

Select supports `[(value)]`, `defaultValue`, `[(open)]`, `defaultOpen`, Reactive Forms, `ngModel`, Signal Forms through `[formField]`, and the `uiFormControl` adapter. Explicit values override defaults. `readonly` keeps the control focusable and prevents changes. `disabled` removes it from navigation.

`name` adds selected values to FormData. `form` identifies an external native form. `required` enables native validation and directs focus to the visible button. Native reset restores defaultValue on a standalone field. For Angular Forms, use the corresponding form reset API.

Select looks up an external form within its own DOM root. A form in the document cannot shadow one with the same ID inside a shadow root. Reset handling continues if the form appears later or is replaced in the same DOM root. Canceling reset preserves the value.

`(valueChangeDetails)` receives a `UiSelectChangeEvent`. Call `cancel()` to keep the previous value. Selecting the same single value again avoids a redundant onChange.

`[items]="[{value: 'USD', label: 'US dollar'}]"` supplies labels before the list mounts, including during SSR. Without items, Select reads labels from option text. An explicit `label` on Item disables text observation for that item. Value's `template` accepts a `TemplateRef<UiSelectValueContext>` with `$implicit` and `labels` to customize the display.

## Data-driven virtual lists

For thousands of similar options, enable `virtualScroll` on the Select root and pass the entire array to `[items]`. Select creates the rows from data using CDK Virtual Scroll. The DOM contains the visible rows and a small buffer. Without `virtualScroll`, `items` supplies only labels, and your template projects options and groups. In standard mode, set `disabled` directly on Item. The matching metadata field applies to rows created by the virtual list.

```ts
import { signal } from '@angular/core';
import type { UiSelectOption, UiSelectValue } from './ui/select';

export class LargeSelectExample {
    readonly options: readonly UiSelectOption[] = Array.from({ length: 5000 }, (_, index) => ({
        value: `option-${index + 1}`,
        label: `Option ${index + 1}`,
        disabled: (index + 1) % 25 === 0,
    }));
    readonly selected = signal<UiSelectValue>('option-4999');
}
```

```html
<ui-select virtualScroll searchable [items]="options" [(value)]="selected" name="option">
    <ui-select-trigger aria-label="Option from a large list">
        <ui-select-value placeholder="Choose an option" />
    </ui-select-trigger>
    <ui-select-content />
</ui-select>
```

`UiSelectOption` contains `value: string`, `label: string`, and an optional `disabled: boolean`. Values must be unique. Virtual mode throws on duplicates to prevent ambiguous selection. Use stable IDs and pass a new array when the data changes. Labels are available to the trigger before opening, including during SSR. Selection persists when the corresponding row leaves the DOM.

To migrate from `@for`, move the data into `[items]`, enable `virtualScroll`, and remove the `<ui-select-item>` loop from Content. Leave Content empty as shown in the example. Angular still creates projected views, so adding a flag to an existing `@for` loop over 5000 rows leaves that work in place.

Virtual rows display plain `label` text at a fixed height. Use standard projected items for groups, dividers, custom icons, row templates, and wrapping multiline content. You can still customize the selected value in the trigger through Value's `template`.

The `density` scale uses row heights of 28/36/44 px and gaps of 0/2/4 px for compact/default/comfortable. The resulting virtual row strides are 28/38/48 px. Keep the fixed heights intact. Custom heights or multiline markup would put the layout out of sync with CDK calculations. Set trigger `size` independently.

Virtual mode disables `alignItemWithTrigger` automatically because the selected row may be outside the DOM. The panel uses standard trigger-relative placement with `side`, `align`, offsets, and collision settings.

Keyboard navigation, typeahead, and search use the full array, including unmounted options. Navigation skips `disabled` options and respects `loopFocus`. Without search, focus stays on the virtual viewport. Home and End select the first and last enabled options. While typing a query, DOM focus stays in the input and Home/End move the caret. `aria-activedescendant` points to a row only after it mounts.

Virtualization limits the number of rendered rows. Filtering and search still operate on the entire array you supply. Server loading and pagination remain application responsibilities.

Virtual mode preserves the Select contract for `multiple`, `[(value)]`, CVA/Reactive Forms, Signal Forms, cancellation through `valueChangeDetails`, `name`/FormData, `required`, `readonly`, and native reset. Use the form API to reset Angular Forms. A standalone Select restores its initial value. Selected values remain in the model and form submission when their rows leave the viewport.

## Keyboard controls and additional options

- Enter, Space, and ArrowDown open the list. ArrowUp opens it on the selected or last enabled item.
- Arrow keys, Home, and End move focus and skip disabled items. `loopFocus=false` stops navigation at the edges.
- Type to match the start of a label. Repeat a letter to cycle through matches. Space continues a multiword label.
- Escape returns focus to the trigger. Tab continues in logical form order, even with an empty list.
- Tab accounts for native editable regions, positive `tabindex` values, and CSS visibility. A visible descendant of a `visibility:hidden` ancestor can receive focus. `visibility:collapse` excludes an element.
- Once search closes, typing on the trigger uses the full collection again, regardless of the previous filter.
- `highlightItemOnHover=false` disables pointer-driven highlighting.
- The `searchable` extension adds a search input with aria-activedescendant, including in multiple-selection mode. Use `virtualScroll` for thousands of flat options. Choose Combobox for a standalone text input and server-side search.
- `ui-select-content` accepts `searchSize="sm"` for compact search. Set `[searchAutoFocus]="false"` to focus the selected or first enabled item on open. Click the search input or press Shift+Tab from the list to reach it. Tab from search returns to an enabled option. At the outer edges of the popup, Tab continues through the form. Search autofocus is on by default.

See `/forms#select-examples` for examples. In “Virtual list with 5000 options,” click “Load 5000 options” to generate the data. Toggle search without creating 5000 projected items. In addition to checking mobile layout, test with screen readers and physical iOS and Android devices.
