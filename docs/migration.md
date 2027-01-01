# Upgrade to the current iEX UI contracts

Update the installed sources and their consumers together. Review the CLI dry run and keep local edits when resolving conflicts. Build with strict Angular templates and check static attributes as well. Angular can leave a removed attribute on the DOM without reporting a template error.

## Upgrade to iEX UI 2.x

Install the [2.x CLI](installation-and-contracts.md#install-from-npm) and use its bundled catalog. If you previously installed the private archive as `@iexexchanger/iex-ui-cli`, remove that development dependency before installing `@iexexchanger/ui-cli`. Both provide the `iex-ui` binary. Keep your configuration, installation lock, saved bases and customized components. If you maintain a copy of the components, preview the update against your existing installation before replacing any files. Component imports and Angular bindings stay the same.

`UiCommandEmptyComponent` now uses Angular content projection for its fallback. If you subclass it, remove calls to `super.ngAfterViewInit()` and `super.ngOnDestroy()` and drop `override` on those two hooks. The component no longer exposes `hasProjectedContent`. Project a custom message into `<ui-command-empty>` or leave the element empty and set its `text` input.

The sections below also cover migrations from older snapshots. Apply only the changes that match your installed sources.

## Upgrading an existing CLI installation

1. From the application root, preview the update with `pnpm exec iex-ui update --dry-run`. Inspect changes with `pnpm exec iex-ui diff` and [review any conflicts](cli-upgrades.md#review-a-merge-and-undo-an-update) before applying the update.
2. Run `pnpm exec iex-ui update`. The CLI preserves files marked `removed-upstream`. Review any local changes and migrate the imports before moving those files out of the source tree.
3. Check the following paths relative to the configured components directory. TypeScript can still compile these files through a broad `include` pattern after they disappear from the public exports. For example, the retired Tooltip wrapper calls methods removed from the directive.
   - `calendar/range-calendar.component.ts`
   - `input/input-overlay-label.directive.ts`
   - `input-group/input-group-overlay-label.directive.ts`
   - `tooltip/tooltip-trigger.component.ts`
4. Rebuild the application and run the preview again. The CLI keeps a record of retired files. A `local=missing` entry means there is no file left to move.

Projects that import this checkout directly already use the updated file tree.

## Selection and data

| Previous usage | Replacement |
| --- | --- |
| Combobox `[(values)]` | Use `[(value)]` with `multiple` and a string array. A reset to `null` clears the selection. Single selection takes a string or `null`. |
| Combobox chip `removable` | Set `showRemove`. |
| Checkbox `UiCheckboxVisualState` | Keep the checked value boolean and bind `indeterminate` separately. |
| Chart `UiChartDatum` or `UiChartInput` | Use `UiChartMultiDatum` for every row. Change `{ label: 'May', value: 10 }` to `{ label: 'May', values: { value: 10 } }`. Match the keys to the series configuration. |
| Calendar `placeholder` or `defaultPlaceholder` | Use `month` to control navigation or `defaultMonth` to set an initial month when there is no selection. |
| Calendar `layout="month-and-year"` | Set `captionLayout="dropdown"`. The default caption is a label. |
| Calendar `showWeekNumber` | Use `showWeekNumbers`. |
| `isCalendarDateDisabled` | Set `minValue`, `maxValue`, `bookedDates` and `isDateUnavailable` on the calendar as needed. |
| Range Calendar imported from Calendar | Import `UiRangeCalendarComponent` from `@ui/components/range-calendar` and replace `placeholder` with `defaultMonth`. |
| Carousel `opts.axis` | Set `orientation` to `horizontal` or `vertical`. |

## Native controls

Move the contents, accessible name, IDs and handlers to the element carrying the directive. Keep one focus target for each action.

| Previous element | Replacement |
| --- | --- |
| `ui-toggle` | `<button uiToggle>` |
| `ui-tabs-trigger` | `<button uiTabsTrigger>` or `<a uiTabsTrigger>` for a link |
| `ui-alert-dialog-action` and `ui-alert-dialog-cancel` | `<button uiAlertDialogAction>` and `<button uiAlertDialogCancel>` |
| `ui-message-scroller-button` | `<button uiMessageScrollerButton>` |
| `ui-tooltip-trigger` | Import `UiTooltipTriggerDirective` and add `uiTooltipTrigger` to the target. For a disabled button, use a surrounding `<span uiTooltipTrigger tabindex="0">` with an accessible name. |

Use `aria-label` in place of `ariaLabel` on Toggle, Toggle Group Item, Switch and Radio Group Item. Give Switch a string `name`. On the first, previous, next and last pagination controls, replace `label` with `text`.

## Panels and timing

- Replace Drawer and Sheet `direction` with `swipeDirection`. Map `bottom` to `down`, `top` to `up` and keep `left` and `right`. Drawer defaults to `down` and Sheet to `right`. An explicit Sheet Content `side` takes precedence.
- Replace `scrollMode="viewport"` with `[scrollable]="true"` and `scrollMode="content"` with `[scrollable]="false"`. Drawer Content defaults to false and Sheet Content to true. Replace `data-drawer-no-swipe` with `data-base-ui-swipe-ignore`.
- Set Sidebar `collapsible` to `icon`, `offcanvas` or `none`. The default is `icon`. Choosing `none` also disables the mobile dialog.
- Replace Popover Content `repositionOnScroll` with `scrollStrategy`. Use `reposition` to follow the anchor, `none` to stay in place or `close` to dismiss.
- Replace Avatar Fallback `delayMs` and Tooltip `delayDuration` with `delay` in milliseconds. Rename `disableHoverableContent` to `disableHoverablePopup` on the tooltip and provider.
- For a tooltip that opens on activation, control `open` from the target and set `[closeOnClick]="false"` on the trigger. Handle dismissal through `openChange`. Remove `triggerMode`.
- Call `message()` on Sonner in place of `show()`. Custom toast hosts must pass the toaster ID and a stable owner symbol to `setPositionPaused` when pausing and resuming.

## Appearance and fields

| Previous setting | Replacement |
| --- | --- |
| Accordion `bordered` and `[showChevron]="false"` | Use `variant="bordered"` on the root and `iconMode="none"` on the trigger. |
| Destructive Alert `soft` | Add `class="border-destructive/20 bg-destructive/6"`. |
| Alert Dialog root `size` | Set `size="default"` or `size="sm"` on `ui-alert-dialog-content`. Apply custom width classes for larger dialogs. |
| Skeleton `tone` and `animation` | Add `bg-muted/50` for soft, `bg-foreground/10` for strong or `animate-none` to stop the pulse. |
| `--input-container-height` and `--input-border-radius` | Use `--input-control-height` and `--field-container-radius`. Set `--ui-input-height` for a single input. |
| `--ui-collapsible-content-height` | Use `--collapsible-panel-height`. |
| Hover Card `--radix-hover-card-*` properties | Use `--anchor-width`, `--available-height` and `--transform-origin`. |

Replace `uiInputOverlayLabel` and `uiInputGroupOverlayLabel` with a native `label` whose `for` matches the input ID. Password Input projects a plain label. For floating labels, supply `placeholder=" "` explicitly and style the label in the application. Target `data-input-group-control` and `data-input-group-button` for custom groups.

Custom themes must define `--error-foreground`, `--primary-button-hover-bg-weight` and `--primary-button-hover-mix-color`. The [foundation stylesheet](../packages/ui/styles/foundation.css) provides values for both light and dark palettes.

## Custom components and installations

- Read the Accordion `variant()` or `data-variant` in place of `isBordered()` or `data-bordered`. Register and unregister items with the same key signal. On Collapsible, read `disabled()` and assign an explicit ID to the trigger for external ARIA relationships.
- Provide `labelledBy` on `UiFormControlState`. Use `null` if no label ID is available. Implement `scrollIntoView()` on custom Select and Combobox items and expose the Combobox group with `getGroupId()`. Dropdown Menu items outside the panel follow registration order.
- Read `resolvedSwipeDirection()` in place of Drawer `getDirection()`. Register title and description IDs with getters. Use a template element reference in place of Tooltip or Hover Card `getHostElement()`.
- Browser test doubles for media queries must implement `addEventListener` and `removeEventListener`.
- Read [registry/index.json](../registry/index.json) and filter by item type in place of `registry/components.json`. Replace `base` with the required layers from `styles`, `utils`, `overlay`, `theme` and `viewport`. Replace `calendar-primitive` with `calendar`. Install `range-calendar` separately when needed.
- Update bookmarks from `/reference/<component>` to `/components/<component>`. Retired page URLs return HTTP 404.
