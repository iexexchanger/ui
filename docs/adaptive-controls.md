# Adaptive controls

Use the available space around a control to decide how much to show. Keep drafts in the
application so a change of layout can recreate a view without losing the user's work.

Register one provider to let controls choose a presentation when they open. Use the same form, options, validation, labels and selection model at every width. The showcase and the SSR site register this provider in their shared application configuration.

See the [provider reference](providers.md#provideuiadaptivecontrols) for all options and [example profiles](providers.md#profiles) for desktop, mobile, tablet and WebView.

## Install and enable

Make sure the document declares the device viewport. Browsers that use a wide virtual layout viewport on phones can otherwise select the desktop presentation. The CLI leaves the application document under the host's control.

```html
<meta name="viewport" content="width=device-width, initial-scale=1" />
```

In your [initialized Angular workspace](installation-and-contracts.md#install-from-npm), preview the changes before adding Drawer and the controls your application uses.

```sh
pnpm exec iex-ui add drawer select combobox date-picker --dry-run
pnpm exec iex-ui add drawer select combobox date-picker
pnpm install
```

Add the provider to the application's existing Angular configuration. It also works in route providers or a component's providers.

```ts
import type { ApplicationConfig } from '@angular/core';
import { provideUi } from '@ui/components/drawer';

export const appConfig: ApplicationConfig = {
    providers: [provideUi()],
};
```

The default profile works without device detection. A picker measures the space around its trigger. A shell, table or form can adapt to a narrow panel on a wide screen. The application still owns navigation, translations, pagination requests and persistence.

To customize one policy, pass only the options you need. This example keeps pickers inside the size constraints of their column and uses the same thresholds as the default shell.

```ts
provideUi({
    adaptive: {
        widthSource: 'container',
        breakpoint: 768,
        searchThreshold: 100,
        closeLabel: 'Close',
    },
    layout: {
        mobile: 640,
        desktop: 1024,
        navigation: 'auto',
        table: 'auto',
        tabs: 'auto',
    },
    preferences: { motion: 'system', direction: 'ltr' },
});
```

Import `UiPreferencesDirective` from `@ui/core/behavior` and put `uiPreferences` on the application shell to apply the [preference scope](angular-configuration.md#change-preferences-while-a-panel-is-open). Use `provideUi({ adaptive: false })` on a route to opt out of inherited picker adaptation. A layout-only application can register `provideUiLayout` from `@ui/core/behavior`. To enable just the overlay policy, import `provideUiAdaptiveControls` from `@ui/components/drawer` and pass the contents of `adaptive` directly.

A consumer can still install a connected Select without Drawer. Without the provider, an explicit drawer or fullscreen request on a connected picker falls back to its anchored panel and logs a development warning. Remove the provider to return to the original defaults. Keep any independently requested dialog geometry or Cascade Select options in mind when rolling back.

## Choose the presentation

| Task | When space permits | Compact layout |
| --- | --- | --- |
| Select | Anchored listbox | Bottom drawer. Search stays available without forcing the keyboard to open. |
| Combobox | Anchored results | Full-height editor with one active search field. A projected popup editor takes precedence. |
| Dropdown Menu, Context Menu and Menubar panels | Connected menu | Bottom drawer with a separate Back action for a nested level. |
| Popover and Date Picker | Connected content | Bottom drawer. The date picker displays one month and defaults to larger cells. |
| Cascade Select | Connected hierarchy | Its existing drawer below 1024 CSS pixels. An explicit `mobileDrawer` binding wins. |
| Dialog and UiDialogService | Centered modal | Small and medium dialogs align to the bottom. Larger dialogs use the full viewport. An explicit top placement stays in place in auto mode. |
| Inline Command, Calendar and Range Calendar | Inline content | Keep the inline layout. Host a palette in a large Dialog to get a full-height search surface. |
| Data Table | Native table | Generate cards from column metadata, supply a summary template or keep the native table. |

For connected pickers, auto mode uses a 768 CSS pixel breakpoint. At the breakpoint, space on the larger side of the trigger must also accommodate three 48 px rows and 16 px of padding. Search adds 52 px. The calendar allowance is 348 px. A compact panel uses the full height below 480 px of visible height. These allowances are layout defaults. They do not limit how many rows a user can reach.

Use a container boundary for narrow columns on desktop. It measures the smaller of the layout viewport and the parent content box, skipping wrappers with `display: contents`. The parent should have a width independent of the popup. Dialogs follow the viewport. A zero breakpoint disables the compact width rule and retains the space check.

```ts
provideUiAdaptiveControls({
    widthSource: 'container',
    breakpoint: 720,
    families: { menu: 'anchored', calendar: 'drawer' },
    dialogs: 'auto',
    cascadeDrawer: true,
    closeLabel: 'Close',
    doneLabel: 'Done',
    backLabel: 'Back',
});
```

A control's explicit `presentation` wins over its family setting, followed by the profile's default presentation. An explicit `auto` requests measurement. Nested providers inherit unspecified settings and merge the family map. The family keys are `select`, `combobox`, `menu`, `calendar` and `popover`. The connected panel choices are `auto`, `anchored`, `drawer` and `fullscreen`. Dialog uses `auto`, `centered`, `bottom` and `fullscreen`.

Set `presentation` on Select, Combobox, Dropdown Menu or Popover **content**, on Date Picker itself, on Dialog content or in the service configuration. Set `panelLabel` on picker content when a custom trigger does not describe the task. Use the popover's accessible name for hosted content. Give focusable controls their own names. Supply localized action labels in the application.

## Use a short list or a searchable drawer

A short Select drawer fits its contents. With nine or more options, the adjustable drawer normally opens at 60% of the viewport height and offers 30%, 60% and 95% stops. When the title wraps or the text grows, the two lower stops can rise to keep room for search and a result. Drag the handle or use Expand and Collapse. The drawer remembers the chosen stop as the text size changes.

When a software keyboard reduces the visible area, a searchable drawer can use its full height. The editor keeps its focus and selection. The original height controls return when the keyboard closes. Set `adaptive.expandable` to `false` to keep a single height. Fullscreen panels have no resize handle.

At 100 options, modal Select adds search automatically. The count uses the full collection before filtering. Set `adaptive.searchThreshold` to zero to disable automatic search. An explicit `[searchable]="true"` or `[searchable]="false"` on Select takes priority. A query can stay active after rotation into an anchored panel.

The ordinary close button shows an [X icon](icons.md#close-an-adaptive-panel). Localize its accessible name with `closeLabel`. Back returns to a parent menu. Done finishes a multiple selection. For a staged selection use the separate Apply and Cancel controls.

## Commit a selection

Single selection commits immediately. Multiple selection is live by default. Use `staged` with `multiple` to keep a draft until the user chooses Apply. Cancel, Escape and dismissal discard the draft. An external write updates the draft from the new value. A layout change alone does not submit it.

```html
<ui-select name="categories" multiple staged [(value)]="categories">
    <ui-select-trigger aria-label="Categories">Categories</ui-select-trigger>
    <ui-select-content panelLabel="Categories" applyLabel="Apply" cancelLabel="Cancel">
        <ui-select-item value="books">Books</ui-select-item>
        <ui-select-item value="music">Music</ui-select-item>
    </ui-select-content>
</ui-select>
```

Keep the form binding on the root. The listbox stays inside the active panel. Arrow keys and Enter work inside it. In a searchable drawer, Shift+Tab moves from the list to the search input and Tab returns to the active option. The panel preserves the query and caret during a layout switch. The original trigger receives focus on explicit dismissal.

## Offer a record summary

Choose a stable row key. In `compactView="auto"`, a column with a `priority` or `mobileRole` enables generated cards. Lower priority numbers appear first. Use `title`, `subtitle`, `value`, `badge` or `action` for the main content. Put secondary fields in `details`. Keep actions in the same cell templates used by the table.

```ts
import type { UiDataTableColumn } from '@ui/components/data-table';

type RecordRow = { name: string; status: string; reference: string };

const columns: readonly UiDataTableColumn<RecordRow>[] = [
    { id: 'name', header: 'Name', mobileRole: 'title', priority: 1, value: row => row.name },
    { id: 'status', header: 'Status', mobileRole: 'badge', priority: 2, value: row => row.status },
    { id: 'ref', header: 'Reference', mobileRole: 'details', value: row => row.reference },
];
```

Set `layout.table` to `'cards'` to enable compact summaries for ordinary columns throughout a scope. Choose `compactView="table"` for a comparison that always needs the native grid. A custom `summary` takes precedence over generated content. The summary uses the same row keys, page and selection as the table. Its toggle returns to the table for sorting, comparing columns and accessing column actions. The default threshold is 640 CSS pixels of local width. Virtual tables retain their fixed-row layout. Set the threshold to zero to keep the table at all widths.

```html
<ng-template #record let-row let-selected="selected">
    <strong>{{ row.name }}</strong>
    <span>{{ row.status }}</span>
    @if (selected) { <span>Selected</span> }
</ng-template>
<ui-data-table
    [rows]="rows"
    [columns]="columns"
    [rowKey]="rowKey"
    selectionMode="multiple"
    [summary]="record"
    [summaryBreakpoint]="640"
    summaryLabel="Summary"
/>
```

For compact filters, use the table's filter controls or project a draft editor into `ui-filter-sheet`. Copy the draft into the applied filter on `applied` and discard it on `canceled`. Use `ui-action-sheet` to emit an action ID on selection. Both components ship with Drawer.

## Adapt navigation and content together

Install `app-shell` and `master-detail` and import `UiAppShellComponent`, `UiMobileHeaderComponent` and `UiMasterDetailComponent` from their respective component entry points. Start with `active = signal<string | null>('inbox')` and `detail = signal(false)`. Provide a stable array of destinations such as `[{ id: 'inbox', label: 'Inbox' }, { id: 'sent', label: 'Sent' }]`.

```html
<ui-app-shell [items]="destinations" [(active)]="active">
    <ui-mobile-header>Messages</ui-mobile-header>
    <ui-master-detail [(detailOpen)]="detail">
        <div uiMasterList>
            <button type="button" (click)="detail.set(true)">Open message</button>
        </div>
        <label>Reply <textarea name="reply"></textarea></label>
    </ui-master-detail>
</ui-app-shell>
```

App Shell reuses one navigation tree. Below 640 CSS pixels it places navigation at the bottom. At 640 it uses a rail and at 1024 it places the full menu at the side. Override `navigation` for one shell. The application decides what to display for the active ID. Master Detail uses its own width, keeps both panes mounted and returns focus to the originating item on Back. Bind `detailOpen` to the application's record selection if it also controls routing.

| Component | What changes in a narrow space | What the application supplies |
| --- | --- | --- |
| Action Bar and Sticky Actions | Lower-priority commands move into the overflow menu. | Stable IDs, labels, priorities and an `invoked` handler. |
| Horizontal Tabs | With `provideUi()`, a native selector replaces the strip below the smaller of the mobile threshold and 112 px per trigger. Focus follows the active control across layout changes. Lists with links keep the strip to preserve native navigation. | A localized `compactLabel`. Set `compactMode="scroll"` to retain the strip. |
| Stepper and Chart | Stepper shortens inactive labels at its compact threshold. The chart legend can wrap into a grid. | Meaningful step names, labels and accessible data. |
| Pagination | `compactMode="more"` and `"infinite"` keep a visible next-page button. | Append rows on `pageChange` when `append()` is true. Set `busy` while loading. The default `pages` preserves page replacement. |
| [Adaptive Form](form-workflows.md#lay-out-a-form-and-review-steps) | Fields reflow and actions stay near the visible edge. | Form controls, validation and optional step boundaries. |
| Tooltip | An explicit touch help control provides a way to open help. | Enable `touchHelp` on a dedicated help trigger so taps on the main action retain their meaning. |

## Choose a touch interaction

- [Swipe Actions](components/swipe-actions.md) reveals commands without running them on swipe. Keep confirmation in the command handler. Set `layout.swipeActions` to `false` to retain button access only.
- [Pull to Refresh](components/pull-to-refresh.md) emits a refresh request. The owner loads data and reports pending work. Use Scroll to Top for a long scroll region.
- [Wheel Picker](components/wheel-picker.md) offers scroll snapping and keyboard selection. Initial alignment keeps a null selection empty. Use the arrows for one row or Page Up and Page Down for three rows. Supply a label and a form name when the selected value must be submitted.
- [Media Gallery](components/media-gallery.md) opens images in a fullscreen viewer with zoom. Include alternative text with each image.
- [Search Bar](components/search-bar.md) keeps recent queries only when `historyLimit` is positive. Reducing the limit discards older entries permanently. Set it to zero to clear the history. Suggestions supplied by the application remain available.
- [Onboarding](components/onboarding.md) reports completion or skipping. Persist that choice in the application if it should survive navigation.
- [Connectivity](components/connectivity.md) reports the browser's network status. Use an application request to confirm service availability before promising a retry.

## Touch, keyboard and embedded browsers

The adaptive panel respects explicit density and task attributes. For a larger control scale across a whole form, use `data-ui-task="touch"` on the form or supply a touch task through `uiPreferences`. Use `uiFocusRegion` with insets for sticky actions and scrollable forms. Keep native input types, autocomplete and form names. Use `ui-responsive-overlay` for custom forms with different markup, and keep their draft in the parent.

The Drawer follows the visible viewport when the software keyboard resizes it. A native wrapper may provide safe area lengths through `--ui-drawer-safe-top`, `--ui-drawer-safe-right`, `--ui-drawer-safe-bottom` and `--ui-drawer-safe-left`. Set them on a scope inherited by the portal. Supply physical insets once, excluding the keyboard.

For a PWA, Telegram Mini App, Capacitor application or native wrapper, see the [optional mobile host integration](mobile-host.md). For a host with its own Back action, connect `listenBack` to its event source. Register only while a panel is open. Dispatch to the most recent subscriber first and stop at the first true result. If no layer handles the request, let the application navigate normally. The provider adds no browser history entries. For a cancelable DOM event emitted by the host, one possible adapter is shown below.

```ts
/**
 * Connects the host's cancelable Back request to one open layer.
 * @returns A teardown callback for close and route destruction.
 */
function listenBack(consume: () => boolean): () => void {
    /**
     * Lets the host navigate only if no active layer has handled the request.
     */
    const handle = (event: Event): void => {
        if (!event.defaultPrevented && consume()) event.preventDefault();
    };
    document.addEventListener('host-back', handle);
    return () => document.removeEventListener('host-back', handle);
}

provideUiAdaptiveControls({ listenBack });
```

## Verify the integration

On a component page choose **Devices** to open its live example in an isolated frame. Fit keeps the initial phone within the available space. Choose a preset for an exact size or enter a custom width. Scroll inside the preview to explore larger screens. Rotate the frame while editing a value. Compare the desktop example, then try RTL, dark mode, enlarged text, touch spacing, a shorter viewport and safe areas. These controls simulate layout constraints. Use the [browser checks](quality.md#adaptive-layout-and-touch) and real devices for interaction testing.

1. Open the same list at 390 and 1024 px. Check its accessible name, result count, one active panel, Escape and focus return.
2. Resize an open staged list inside a column across the breakpoint. Verify the draft, then dismiss from the host and check that the form still contains its original value.
3. Filter the virtual list, select a text range and rotate. Verify the caret, selection and visible result. Repeat with an IME and a hardware keyboard.
4. Open a nested menu in RTL. Close the child, verify focus on its parent item, then close the parent. Reopen after navigation.
5. Test keyboard appearance, safe areas, native file handoff and host Back in the target WebView. Verify screen reader announcements on the target OS.

See the [touch scenarios](../tests/e2e/controls-touch.spec.ts), [container tests](../tests/e2e/adaptive-controls.spec.ts) and [catalog reflow checks](../tests/showcase/mobile-layout.spec.ts).

## Open an overlay in a narrow column

Import the three parts from `@ui/components/responsive-overlay`. The default `widthSource`
is `viewport`, with a breakpoint of 768 CSS pixels. In `container` mode the smaller of the viewport
and the parent's content box determines the layout. Give that parent a real box with a width
independent of the trigger. At the breakpoint the Popover opens. Below it the modal Drawer opens.
The server renders the trigger only. Only open panels observe the parent. Without ResizeObserver
the component remeasures on opening and viewport width changes.

```html
<section class="w-full max-w-sm">
    <ui-responsive-overlay
        widthSource="container"
        [breakpoint]="520"
        panelLabel="Filters"
        [(open)]="open"
    >
        <button type="button" uiResponsiveOverlayTrigger>Filter</button>
        <ng-template uiResponsiveOverlayContent let-mode>
            <label>
                Query
                <input
                    #field
                    data-responsive-focus="query"
                    [value]="draft()"
                    (input)="draft.set(field.value)"
                />
            </label>
            <button type="button" (click)="open.set(false)">Cancel</button>
        </ng-template>
    </ui-responsive-overlay>
</section>
```

Declare `open = signal(false)` and `draft = signal('')` on the host. Give each focusable field a
unique, stable `data-responsive-focus` value. The new view restores the matching field, selection
range and direction. A missing or disabled target falls back to the new panel's initial focus.
If `widthSource` changes while a panel is open, the original view remains mounted until the
component can measure the new boundary and transfer focus. A normal close clears the pending
transfer and disconnects the container observer.

| Interaction                    | Close and focus behavior                                                                                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Escape in a nested Date Picker | The picker closes first and focuses its button. A second Escape can reach the outer panel.                                                                                        |
| Outside click                  | One dismissible layer handles the interaction. Clicking inside a child portal counts as an interaction inside its parent.                                                         |
| Cancel                         | Use a non-submit button and set the outer open model to false. A normal close returns focus to the live trigger. Decide explicitly whether cancellation should discard the draft. |
| Submit                         | Validate before closing. Focus the first invalid field and associate the error using `aria-describedby`. Close only after a successful submission.                                |
| Navigation                     | Destruction releases portals and scroll locks. When the original trigger goes away, route-level focus belongs to the destination. Move focus to its heading or main content.      |

### Mobile forms and fixed controls

Inside a Drawer, put long content in `ui-drawer-scrollable` and place `ui-drawer-footer` after
it so the action stays reachable. If they share a form, make the form a flex column with
`min-block-size: 0`. The Drawer caps a vertical panel's maximum height at the visual viewport,
including its outer margins. Inset and flush variants account for the device's safe area.
Embedded views can supply CSS lengths through `--ui-drawer-safe-top`, `--ui-drawer-safe-right`,
`--ui-drawer-safe-bottom` and `--ui-drawer-safe-left` on the panel. These replace the corresponding
physical device insets. Exclude keyboard height from these values.

## Prioritize commands in a toolbar

Import `UiToolbarOverflowComponent` and the `UiToolbarAction` type from `@ui/components/toolbar`.
Give the row a finite width. The component preserves source order within the visible buttons and
the menu. Higher priorities get space first, with earlier commands winning ties. The default is
zero. An oversized label can move into the menu while smaller commands remain visible.
Set `--ui-toolbar-action-gap` on the toolbar to change spacing. It defaults to `0.5rem`.
Percentage values resolve against the available row width. Measurements retain fractional
pixels at zoom levels where rounding each button would wrap the last command.

```html
<ui-toolbar-overflow [actions]="actions" moreLabel="More actions" (invoked)="runCommand($event)" />
```

```ts
readonly actions: readonly UiToolbarAction[] = [
    { id: 'export', label: 'Export report' },
    { id: 'save', label: 'Save', priority: 10 },
    { id: 'delete', label: 'Delete', disabled: true },
];
```

Use unique IDs and localize all visible names. An optional `shortcut` is a menu hint. Register
shortcuts in the application. Tab reaches visible buttons, ArrowDown opens the menu, and Escape
returns to its trigger. If a focused action moves into the menu during a resize, focus follows
the overflow button. When the action becomes visible again while selected in the menu, it
receives focus. Inert measurement labels never receive focus. Commands wrap before hydration.
Keep navigation links and submenu state in Navigation Menu.

## Protect focus and reading order

Import `UiFocusRegionDirective` and `UiBidiTextDirective` from `@ui/core/viewport`.
Apply `uiFocusRegion` to the scrolling element. Pass occupied **physical** edge sizes in local
CSS pixels. Reserve enough space at the scroll boundaries to reveal the first and last controls.

```html
<section
    uiFocusRegion
    [focusInsets]="{ top: 36, right: 84, bottom: 40 }"
    dir="rtl"
    class="h-64 overflow-auto"
>
    <bdi uiBidiText="ltr">AC-123-XYZ</bdi>
    <span uiBidiText="ltr">−12.50 AED</span>
    <span uiBidiText>{{ address() }}</span>
</section>
```

The region adjusts its own scroll offsets after focus moves or the visible viewport resizes
or pans. Update `focusInsets` with a new object when pinned controls change size. The directive
rechecks the current focus even if the scroll container keeps its original dimensions.
The text directive uses directional isolation without inserting control characters into copied
text. A bare attribute uses automatic direction detection. Keep the sign and currency in the same
isolated element as the amount. Mirror navigation arrows where their meaning follows reading
direction. Preserve the orientation of identifiers, logos and physical image coordinates.

## Announce a result once

Import `UiLiveAnnouncementsComponent` from `@ui/core/viewport`. Mount one instance per independent
stream before issuing updates. Its initial message stays silent during hydration. The default
delay of 250 ms coalesces routine updates into the latest summary. An empty message clears both
regions and cancels a queued summary. Reserve assertive announcements for errors that demand
immediate action. Avoid sending the same message through a second live region.

```html
<ui-live-announcements
    [message]="summary()"
    [priority]="needsAction() ? 'assertive' : 'polite'"
    [delay]="250"
/>
```

## Edit without dragging

- In Data Table column settings, use the move buttons within a pinned group. When one direction
  becomes unavailable, focus follows the other button for that column. Ctrl+Z or Cmd+Z on a move
  button reverses the last local move for that column if its order and group still allow it.
- Focus a Resizable separator. Arrows use the configured step, Shift+Arrow moves by 0.01
  percentage point, and Home and End reach the configured limits. Horizontal arrows respect RTL.
- Focus the Image Cropper frame. Arrows move by 2% of available travel, Shift+Arrow by 10%.
  Use the zoom slider or the plus and minus keys. For precise positions, pass
  `[positionLabels]="{ x: 'Horizontal position (0–1)', y: 'Vertical position (0–1)' }"`.
  Each field accepts fractions from 0 to 1 and becomes disabled on a fixed axis.
- Escape cancels an active drag. On a separator or crop frame, Ctrl+Z or Cmd+Z restores one
  committed local edit. Canceling a later drag preserves that edit for undo. An external model
  replacement takes precedence. Native field editing retains its own keyboard shortcuts.

The verification fixture at `/adaptive-controls` exercises the same controls with an independent
340 px column, a nested Date Picker and mixed-direction table content. The browser tests simulate
a reduced visual viewport in portrait and landscape. Check real keyboards, cutouts and assistive
technology separately on target devices.
