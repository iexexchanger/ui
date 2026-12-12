# Popover

A floating panel with [shadcn/ui Base Nova Popover](https://ui.shadcn.com/docs/components/base/popover) styling and nonmodal [Base UI Popover](https://base-ui.com/react/components/popover) behavior. The design follows `base-nova/popover.json` and the basic, alignment, form, and RTL examples. See `LICENSE.upstream.md` for the design license.

## Parts and usage

Import the following parts from `@ui/components/popover` as needed — `UiPopoverComponent`, `UiPopoverTriggerDirective`, `UiPopoverContentComponent`, `UiPopoverHeaderComponent`, `UiPopoverTitleComponent`, and `UiPopoverDescriptionComponent`.

```html
<ui-popover #settings="uiPopover">
    <button uiButton uiPopoverTrigger variant="outline">Settings</button>
    <ui-popover-content align="start">
        <ui-popover-header>
            <ui-popover-title>Dimensions</ui-popover-title>
            <ui-popover-description>Set the dimensions of the element.</ui-popover-description>
        </ui-popover-header>
        <label uiLabel for="width">Width</label>
        <input uiInput id="width" value="100%" />
        <button uiButton (click)="settings.closePopover({ restoreFocus: true })">Save</button>
    </ui-popover-content>
</ui-popover>
```

The default panel is 288 px wide with 10 px of padding, 10 px gaps, an 8 px radius, `shadow-md`, and `ring-1 ring-foreground/10`. The medium-weight title sits 2 px above the description. Use `class` to override the built-in utilities. For example, `class="w-80 max-h-64"` sets a width and caps the height. The default collision settings keep the panel in the available viewport.

## State and placement

`[(open)]` binds the open state to a signal. `defaultOpen` applies only on the first render. An explicit `[open]="false"` takes precedence. `disabled` closes the panel. Enabling it again leaves the panel closed.

Content accepts `side="top|right|bottom|left|inline-start|inline-end"`, `align="start|center|end"`, `sideOffset` (4 px), `alignOffset` (0 px), `collisionPadding` (8 px), `avoidCollisions`, and `allowCrossAxisFallback`. `data-side` reports the actual placement. Text direction and logical sides follow the active trigger. Multiple triggers inside one root share the content and can change the anchor without unmounting the DOM.

Available CSS variables include `--anchor-width`, `--anchor-height`, `--available-width`, `--available-height`, and `--transform-origin`. Existing components can keep using `--radix-popover-*` and `--radix-popper-*`.

## Focus, transitions, and cleanup

Native buttons default to `type="button"`. Other triggers receive button semantics. Enter activates on keydown and Space on keyup. `disabled` blocks both. `autoFocus` focuses the first available control or the panel itself. Title and Description support dynamic IDs and supply `aria-labelledby` and `aria-describedby`. Without a title, give Content an accessible `aria-label`.

Escape closes the top layer and restores focus. Shift+Tab from the first control returns to the trigger. Tab from the last continues after the active trigger. Outside focus and presses dismiss the panel and leave the chosen external element in control. Customize these behaviors on the root with `closeOnEscape`, `closeOnInteractOutside`, and `restoreFocusOnClose`. Nested panels share a layer stack.

Tab boundaries account for positive `tabindex` values, native radio groups, and independent `contenteditable` hosts without an explicit `tabindex`. Nested editable fragments become separate tab stops only with an explicit `tabindex`. Scrolling a logical child portal counts as internal scrolling. Explicitly closing a parent closes its child popovers and restores focus to the parent's trigger. Independent Dialog and Drawer instances keep their own lifecycles.

The 100 ms entry transition animates opacity, scale (0.95), and an 8 px offset. On exit the panel becomes inert and stays mounted until the transition finishes. Reopening cancels removal. `prefers-reduced-motion` disables transitions. Size observers and event listeners run only while open and are released on close or teardown. Deferred measurements share one animation frame.

Scrolling ordinary containers and changes to visualViewport update placement. `scrollStrategy="close"` also closes the `open` model. `none` keeps the panel in place. The legacy `repositionOnScroll` input still works. The optional `backdrop` and `lockOutsideScroll` extensions default to off. In this Angular API, content projection and a trigger directive replace React `render`, refs, and detached handles.

A press on `backdrop` follows the same top-layer rule as any other outside press, so one click can dismiss only one level. Changing `backdrop` on an open panel preserves the portal, focus, and child layer order. A disabled backdrop stays hidden and ignores input.

## Composite buttons and nested panels

The trigger respects `focusableWhenDisabled` on `uiButton`. A disabled button can receive focus while remaining unable to open the panel. The native `type` defaults to `button`. Your application controls any explicit or dynamic type. Changing placement, spacing, or other settings on an open parent preserves the order of nested layers and the child's handling of Escape.

Set `initialFocus` on Content to a CSS selector for the initial focus target inside the panel. If the target cannot receive focus, Popover selects the first eligible element. Date Picker focuses the active day after the portal mounts.
