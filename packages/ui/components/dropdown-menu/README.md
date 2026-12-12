# Dropdown Menu

An Angular menu with [shadcn/ui Base Nova Dropdown Menu](https://ui.shadcn.com/docs/components/base/dropdown-menu) styling and [Base UI Menu](https://base-ui.com/react/components/menu) interactions. The implementation follows the official `base-nova/dropdown-menu.json` registry item, the examples in the [upstream project](https://github.com/shadcn-ui/ui/tree/main/apps/v4/registry/bases/base), and the Menu source. See `LICENSE.upstream.md` for the design license.

## Usage

```html
<ui-dropdown-menu [(open)]="menuOpen">
    <button uiButton variant="outline" uiDropdownMenuTrigger>Actions</button>
    <ui-dropdown-menu-content class="w-56">
        <ui-dropdown-menu-label>Document</ui-dropdown-menu-label>
        <ui-dropdown-menu-group>
            <ui-dropdown-menu-item (selected)="save()">Save</ui-dropdown-menu-item>
            <ui-dropdown-menu-item href="/documents">All documents</ui-dropdown-menu-item>
            <ui-dropdown-menu-checkbox-item [(checked)]="showDetails">Details</ui-dropdown-menu-checkbox-item>
        </ui-dropdown-menu-group>
        <ui-dropdown-menu-separator />
        <ui-dropdown-menu-sub>
            <ui-dropdown-menu-sub-trigger>Export</ui-dropdown-menu-sub-trigger>
            <ui-dropdown-menu-sub-content>
                <ui-dropdown-menu-item (selected)="exportJson()">JSON</ui-dropdown-menu-item>
            </ui-dropdown-menu-sub-content>
        </ui-dropdown-menu-sub>
    </ui-dropdown-menu-content>
</ui-dropdown-menu>
```

Add the `UiDropdownMenu*` parts you need from `@ui/components/dropdown-menu` to your component's `imports`. `menuOpen` and `showDetails` can be signals. The `ui-dropdown-menu-portal` wrapper remains optional because Content and SubContent create their own CDK portals.

## API

| Part | Options |
| --- | --- |
| Root | `[(open)]`, `defaultOpen`, `disabled`, `loop=true`, `modal=true`, `id` |
| Trigger | `id`, `disabled`. Use a native button, a link, UiButton, or an element with the button role. |
| Content | `side=bottom`, `align=start`, `sideOffset=4`, `alignOffset=0`, `collisionPadding=8`, `class` |
| SubContent | `side=inline-end`, `align=start`, `sideOffset=0`, `alignOffset=-3`, `collisionPadding=8`, `class` |
| Item | `variant=default/destructive`, `inset`, `disabled`, `hidden`, `textValue`, `closeOnClick=true`, `href`, `target`, `rel`, `(selected)` |
| CheckboxItem | `[(checked)]`, `indeterminate`, `inset`, `disabled`, `hidden`, `textValue`, `closeOnClick=false` |
| RadioGroup | `[(value)]` |
| RadioItem | `value`, `inset`, `disabled`, `hidden`, `textValue`, `closeOnClick=false`, `(selected)` |

Selectable items emit `(selectEvent)`. Calling `$event.preventDefault()` cancels the action, value change, and dismissal. A regular Item with `href` renders a native link, preserving Ctrl/Cmd-click, modified Enter, and the target tab. Avoid nesting a button or link inside a menu item that already acts as a button.

Without two-way binding, Checkbox tracks its value locally and syncs when the `checked` input changes. Your application controls `indeterminate`. Selecting a mixed checkbox emits `checkedChange=true`. Checkbox and Radio display a checkmark on the trailing side. The mixed state has its own indicator. Enable `closeOnClick` to dismiss the menu on selection.

## Behavior and styling

- ArrowDown and ArrowUp open the menu and focus the first and last items, respectively. Inside the menu, use the arrows, Home/End, Enter/Space, or typeahead. Set `loop=false` to stop at the ends of the list.
- Repeating a letter cycles through matches. Space extends the current search until a 500 ms pause, after which it selects the current item. Navigation skips hidden and disabled items and follows DOM order when `@for` reorders the list.
- Arrow keys, Home/End, and typeahead scroll the current panel to the focused item while preserving its padding. The outer page and parent dialog stay in place.
- Hover over a submenu trigger for 100 ms to open it. A diagonal pointer corridor prevents accidental switches to neighboring items. In RTL, the arrow icon and horizontal keys reverse direction.
- The arrow key pointing back closes one level. Escape and action selection close the entire tree. Tab continues navigation from the original trigger.
- Multiple triggers reposition a single panel. Reopening the menu or removing the trigger cancels pending focus restoration.
- `modal` blocks background interaction and document scrolling. Set it to `false` to keep the background interactive. You can change the setting while open without recreating the content or losing focus. Nested panels share the event tree, backdrop, and scroll lock.

The panel uses `rounded-lg`, `p-1`, `shadow-md`, a thin ring, and the theme background. The main panel matches the trigger width with a 128 px minimum. Submenus have a 96 px minimum. Set `w-56` for an explicit width. Items have 6 px of horizontal padding, 4 px of vertical padding, and a 6 px gap. SVG icons are 16 px and dense Font Awesome icons are 14 px.

Both transitions take 100 ms and animate opacity and scale (0.95). The panel enters from an 8 px offset on the opening side. On close, it becomes `inert` immediately and unmounts after the transition. Reduced motion disables animations. Long lists scroll within the available space. The panel inherits text direction, theme, and core tokens from the active trigger.

Dropdown Menu shares positioning, resize observation, and portal lifecycle management with Hover Card. Measurements run together in one frame, with no persistent `will-change`. Closing or destroying the menu releases subscriptions, timers, observers, and the scroll lock.

See `/overlays#dropdown-menu-examples` for actions, icons, keyboard shortcuts, destructive and disabled items, checkboxes, radio buttons, three menu levels, a long list, multiple triggers, RTL, placement options, and a menu inside a dialog.
