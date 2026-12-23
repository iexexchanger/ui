# Adaptive controls

Use the available space around a control to decide how much to show. Keep drafts in the
application so a change of layout can recreate a view without losing the user's work.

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
