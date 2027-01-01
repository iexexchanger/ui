# Drawer

An Angular slide-out panel with the styling and composition of [shadcn/ui Base Drawer](https://ui.shadcn.com/docs/components/base/drawer). Its sizing, snap points, modal behavior, and nesting follow [Base UI Drawer](https://base-ui.com/react/components/drawer). Drawer uses Angular signals, CDK Portal, and native CSS transitions. It requires neither React nor Vaul.

The shadcn examples use **base-rhea** with an 8 px inset, a 24 px radius on every corner, and a `black/30` backdrop with 8 px of blur. Drawers open fully unless you specify intermediate positions with `snapPoints`.

Drawer titles wrap long words and identifiers within the header. With the close button visible, the header reserves space for it at the inline end.

## Basic composition

```html
<ui-drawer>
    <button uiButton uiDrawerTrigger variant="outline">Open</button>
    <ui-drawer-content>
        <ui-drawer-header>
            <ui-drawer-title>Edit details</ui-drawer-title>
            <ui-drawer-description>Make your changes and save.</ui-drawer-description>
        </ui-drawer-header>
        <ui-drawer-scrollable>Form content</ui-drawer-scrollable>
        <ui-drawer-footer>
            <button uiButton uiDrawerClose>Done</button>
        </ui-drawer-footer>
    </ui-drawer-content>
</ui-drawer>
```

Import the parts you need from `@ui/components/drawer` and the button from `@ui/components/button`. On a `button`, `a`, `span`, or `div`, combine `uiButton` with `uiDrawerTrigger` or `uiDrawerClose`. Each keyboard activation fires once.

### Optional swipe handle

The handle is hidden by default, including on side drawers. `showSwipeHandle` controls visibility only. You can toggle it while the drawer is open.

```html
<ui-drawer swipeDirection="right" [showSwipeHandle]="false">
    <!-- Right panel without a handle. -->
</ui-drawer>

<ui-drawer swipeDirection="right" [showSwipeHandle]="showHandle()">
    <!-- An application signal controls handle visibility. -->
</ui-drawer>
```

To disable dragging altogether, set `[swipeToClose]="false"` on `ui-drawer-content`. Hiding the handle still lets users drag the panel by touch.

## State and events

| Root API | Behavior |
| --- | --- |
| `[(open)]` | Controls the open state. Set it to `null` to use `defaultOpen`. |
| `defaultOpen` | Initial open state. Defaults to `false`. |
| `disabled` | Prevents users from opening the drawer. |
| `swipeDirection` | `down` (default), `up`, `left`, or `right`. |
| `showSwipeHandle` | Shows the handle. Defaults to `false`. |
| `modal` | `true`, `false`, or `trap-focus`. |
| `disablePointerDismissal` | Prevents outside presses from dismissing the drawer. Also keeps a nonmodal drawer open when focus leaves it. |
| `snapPoints` | Snap positions for vertical drawers. There are none by default. |
| `[(snapPoint)]` | Current snap point. `undefined` selects the initial point. `null` indicates dismissal by gesture. |
| `defaultSnapPoint` | Initial snap point. Defaults to the first point you declare. |
| `snapToSequentialPoints` | Prevents momentum from skipping adjacent snap points. |
| `(openChangeDetails)` | Cancelable event fired before the open state changes. |
| `(snapPointChangeDetails)` | Cancelable event fired before the snap point changes. |
| `(openChangeComplete)` | Fires when the opening or closing transition finishes. |

`UiDrawerChangeEvent<T>` includes `value`, `reason`, the original `event`, and `trigger`. Call `cancel()` in the handler to keep the current state. `preventUnmountOnClose()` keeps the portal mounted after the drawer closes. Call `drawer.unmount()` when your own transition finishes. The root exports itself as `uiDrawer` and exposes `openDrawer()`, `closeDrawer()`, and `toggleDrawer()`.

## Sizing and scrolling

Vertical drawers span the viewport with an 8 px inset on each side. They fit their contents up to `calc(100dvh - 6rem)`. Side drawers occupy 75% of the available width, switching to 24 rem at 640 px. They leave space above, below, and along the outer edge. Custom `h-*`, `w-*`, `max-h-*`, and `max-w-*` classes on the content override these defaults.

When a soft keyboard reduces the visual viewport, a vertical Drawer also caps `panelMaxHeight` at the space left after its margins. Both variants reserve safe areas for content. In embedded browsers you can override the physical device insets on the panel with `--ui-drawer-safe-top`, `--ui-drawer-safe-right`, `--ui-drawer-safe-bottom` and `--ui-drawer-safe-left`. Leave the keyboard height out of these CSS lengths.

For long content, use `ui-drawer-scrollable` or a regular block with `min-h-0 flex-1 overflow-y-auto p-4`. Place the header and footer alongside the scrollable region. An auto-height drawer needs no `h-full`. Set `scrollable` to scroll the entire content region.

Apply `ui-drawer-scroll-fade` to the scrollable region to fade its edges as in the [shadcn/ui scroll fade example](https://ui.shadcn.com/docs/utils/scroll-fade). CSS tracks the scroll position without JavaScript listeners. The top edge fades as scrolling begins, and the bottom edge clears near the end. The mask stays hidden if the content fits. Browsers without `animation-timeline` use a static fade on both edges. Set `--ui-drawer-scroll-fade-size` to control fade depth (default `min(12%, 2.5rem)`) and `--ui-drawer-scroll-fade-reveal` to control how far to scroll before the fade fully appears (default `6rem`). The delivery example applies this optional class only to the list so the heading and buttons stay sharp.

You can still set dimensions with `panelHeight`, `panelWidth`, and `panelMaxHeight`. `stickyHeader` and `stickyFooter` apply to the corresponding parts inside `ui-drawer-scrollable`.

## Snap points

An adaptive picker sets its own snap points to leave room for results when users enlarge text. A standalone Drawer uses the points you supply.

```ts
readonly snapPoints: readonly UiDrawerSnapPoint[] = ['31rem', 1];
readonly snapPoint = signal<UiDrawerSnapPoint | null | undefined>(undefined);
```

```html
<ui-drawer [snapPoints]="snapPoints" [(snapPoint)]="snapPoint" showSwipeHandle>
    <!-- Place the trigger and panel content here. -->
</ui-drawer>
```

Numbers from 0 to 1 represent fractions of the available viewport height. Numbers above 1 represent pixels. Strings accept `px` and `rem`. Drawer merges duplicate positions and caps each point at the actual panel height. Horizontal drawers ignore snap points.

A long swipe can cross multiple points even in sequential mode, which limits momentum only. If the system cancels a touch, the drawer returns to its last confirmed position. Buttons, fields, selected text, and elements with `data-base-ui-swipe-ignore` retain their usual behavior.

The `data-slot="drawer-content"` region allows mouse text selection without starting a drag. To move the panel with a mouse, drag the handle or an empty area of the popup itself. Touch gestures inside the content first check whether native scrolling can handle the motion.

## Nesting and modality

Place each nested `ui-drawer` inside its parent's content. Every portal gets its own layer, and Escape acts only on the top layer. The parent stays mounted until transitions finish. Its scale and height return to normal as soon as the child starts closing. Programmatically closing or destroying a parent closes its children.

Only the root drawer creates a backdrop, so nesting adds no extra dimming or blur. Each new level reduces the scale of the previous panels by 0.05 and leaves a 16 px strip visible. In the Nested example, all four levels open from the right at widths of 768 px and above and from the bottom on phones. Only the mobile layout shows handles.

`modal=true` isolates the background, locks scrolling, and traps focus. `modal=false` keeps the background interactive. `modal="trap-focus"` traps focus while allowing page scrolling and outside presses. Use `disablePointerDismissal` with a nonmodal drawer to keep it open during outside interactions.

By default, the panel itself receives focus so opening a form leaves the mobile keyboard hidden. Set `initialFocus` and `finalFocus` on the content to an HTML element, a lookup function, `false` to disable focus management, or `true` for the default behavior. If the user focuses an element in the drawer or a nested Popover before the initial focus frame, Drawer keeps that focus. After the exit transition, focus returns to the trigger used for the most recent opening.

The native Tab order includes independent editing hosts (`contenteditable="true"`, an empty `contenteditable`, and `plaintext-only`) without adding `tabindex`. Nested editable fragments need an explicit `tabindex` to become separate tab stops. `tabindex="-1"` excludes an element from the tab order. A native radio group contributes one tab stop, either the checked enabled radio or the first enabled radio if none is selected. Sheet follows the same rules.

## Portals and styling

`UiDrawerContentComponent` includes the portal, backdrop, viewport, panel, and inner content. Use `UiDrawerPortalComponent` to configure `container` and `keepMounted` for nested content. Keep the container stable while a portal is open. Changes take effect the next time Drawer creates the portal.

Drawer exports `UiDrawerOverlayComponent` and `UiDrawerSwipeHandleComponent` for custom compositions. The backdrop component relies on the drawer content styles. Use `overlayClass` to style the built-in backdrop. Enable `showCloseButton` to add a close button with a Lucide icon. It is hidden by default.

| Variable | Purpose |
| --- | --- |
| `--drawer-inset` | Distance from the viewport edges. Defaults to 0.5 rem. |
| `--drawer-bleed-background` | Background extension beyond the edge during a drag. |
| `--drawer-overlay-min-opacity` | Minimum backdrop opacity. Set to 0.5 when snap points are present. |
| `--drawer-content-height` / `--drawer-content-width` | Custom panel dimensions. |
| `--drawer-content-max-height` | Maximum panel height. |
| `--drawer-viewport-height` | Measured available viewport height. |
| `--drawer-keyboard-inset` | Space occupied by the on-screen keyboard. |

The panel has `data-slot="drawer-popup"` and the `group/drawer-popup` class. It exposes `data-swipe-direction`, `data-swipe-axis`, `data-snap-points`, `data-expanded`, `data-swiping`, `data-nested-drawer-open`, `data-starting-style`, and `data-ending-style`. The `data-expanded` attribute corresponds to snap point `1`. The inner region has `data-slot="drawer-content"`. Use these attributes in custom Tailwind variants. Dark mode uses the shared semantic tokens.

Opening takes 450 ms and a normal close takes 400 ms. A fast swipe shortens the exit transition based on the remaining distance. `prefers-reduced-motion` disables transitions. The unmount timer reads the actual CSS duration.

## Responsive behavior

Drawer accounts for the VisualViewport and the on-screen keyboard. On narrow screens, a side drawer leaves part of the viewport exposed and a vertical drawer keeps 8 px insets. To use Dialog on desktop and Drawer on mobile, switch between them in the template with an application breakpoint signal. Keep form data outside the conditional branch.

In [Safari on iOS 26](https://base-ui.com/react/overview/quick-start#ios-26-safari), a separate Angular portal attaches the backdrop to `body` with `position: absolute`. A `display: contents` container keeps fixed CDK ancestors from affecting backdrop geometry. A static `body` temporarily receives `position: relative` and regains its original style when the last backdrop unmounts. The panel stays in the top CDK layer. No application configuration is required.

See `/overlays#drawer-examples` for shipping options, all four directions, a swipe handle, four nested levels, a nonmodal drawer, snap points, and a responsive Dialog. Browser width emulation covers layout. Test system gestures and on-screen keyboards separately on iOS and Android devices.

## Handle and backdrop

The content's `showHandle` overrides the root handle setting. The updated default dimensions, hidden handle, and neutral backdrop follow the current shadcn/ui composition.

Styling follows shadcn/ui **Base Rhea** as reviewed on September 8, 2026. The algorithms were checked against Base UI v1.8.0. See `LICENSE.upstream.md` for upstream license notices.


## Layout variants

`variant="inset"` is the default. It adds an 8 px inset and rounds all corners. `variant="default"` places the panel flush with the selected edge and the two adjacent sides of the viewport, rounding only the exposed corners. Both variants support all four directions, nesting, snap points, and independent control of `showSwipeHandle`.

```html
<ui-drawer variant="inset" swipeDirection="down">...</ui-drawer>
<ui-drawer variant="default" swipeDirection="right">...</ui-drawer>
```

In the flush layout, the background extends to the edges and the content respects `safe-area-inset-*`. Changing variants keeps the portal mounted. Set the same variant explicitly on each nested root for a uniform stack. The demo offers an Inset / Default switch for every example.

Locking the document preserves the scroll position and compensates for the missing scrollbar. An existing scrollbar-gutter receives no extra compensation. Overlay scrollbars add no padding. After the last modal layer closes, the shared scroll lock restores the original styles, including `!important`.
