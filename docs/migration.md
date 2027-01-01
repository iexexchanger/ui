# Upgrade to the current iEX UI contracts

Update the copied source files and the code that uses them together. Start with the [2.x changes](#upgrade-to-iex-ui-2x), then [preview the update](#upgrading-an-existing-cli-installation). For older installations, use the tables below to find the APIs your application still uses.

## Upgrade to iEX UI 2.x

If your project still lists `@iexexchanger/iex-ui-cli`, remove that development dependency before [installing `@iexexchanger/ui-cli` from npm](installation-and-contracts.md#install-from-npm). Both provide the `iex-ui` binary.

Keep `iex-ui.config.json`, `iex-ui.lock.json`, saved bases and customized components. Switching the CLI package preserves component imports and Angular bindings. Use the bundled catalog to review changes to the installed files.

### Check custom Command Empty subclasses

`UiCommandEmptyComponent` now uses Angular content projection for its fallback. If you subclass it, remove calls to `super.ngAfterViewInit()` and `super.ngOnDestroy()` and drop `override` on those two hooks. The component no longer exposes `hasProjectedContent`. Project a custom message into `<ui-command-empty>` or leave the element empty and set its `text` input.

## Upgrading an existing CLI installation

Run these commands in your application. With npm, replace `pnpm exec iex-ui` with `npm exec -- iex-ui`.

```sh
pnpm exec iex-ui update --dry-run
pnpm exec iex-ui diff
```

1. [Resolve conflicts](cli-upgrades.md#review-a-merge-and-undo-an-update) and preserve local edits before running `pnpm exec iex-ui update`. If dependencies changed, run your package manager's install command.
2. Review files marked `removed-upstream`. The CLI leaves them in place. Migrate the imports and save any local changes before moving the files out of the source tree.
3. Check the following paths relative to the configured components directory. TypeScript can still compile these files through a broad `include` pattern after they disappear from the public exports. For example, the retired Tooltip wrapper calls methods removed from the directive.
   - `calendar/range-calendar.component.ts`
   - `input/input-overlay-label.directive.ts`
   - `input-group/input-group-overlay-label.directive.ts`
   - `tooltip/tooltip-trigger.component.ts`
4. Rebuild with strict Angular templates and review static attributes. Angular can leave a removed attribute in the DOM without reporting a template error. Repeat the preview. The CLI keeps a record of retired files, so `local=missing` means there is no file left to move.

Projects that import the current library sources directly already use the updated file tree. For supported template and import changes, see the [codemod examples](cli-upgrades.md#migrate-application-code).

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
