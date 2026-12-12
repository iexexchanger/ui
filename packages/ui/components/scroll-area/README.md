# Scroll Area

A native scroll region styled after [shadcn/ui Base Nova Scroll Area](https://ui.shadcn.com/docs/components/base/scroll-area). The implementation follows `base-nova/scroll-area.json`, the vertical, horizontal, and RTL examples, and the [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area) documentation. See `LICENSE.upstream.md` for the design license.

## Usage

Compose `UiScrollAreaComponent`, `UiScrollAreaViewportComponent`, `UiScrollAreaScrollbarComponent`, `UiScrollAreaThumbComponent`, and `UiScrollAreaCornerComponent` from `@ui/components/scroll-area`.

```html
<ui-scroll-area class="h-72 w-64 max-w-full rounded-lg border">
    <ui-scroll-area-viewport aria-label="Transaction history">
        <div class="space-y-2 p-4">
            @for (operation of operations(); track operation.id) {
                <p>{{ operation.title }}</p>
            }
        </div>
    </ui-scroll-area-viewport>
    <ui-scroll-area-scrollbar>
        <ui-scroll-area-thumb />
    </ui-scroll-area-scrollbar>
    <ui-scroll-area-corner />
</ui-scroll-area>
```

For horizontal scrolling, use wide content such as `class="flex w-max gap-4 p-4"` and set `orientation="horizontal"` on the scrollbar. For both axes, include both scrollbars and Corner. Constrain height with a class on the root. Without a fixed height, the horizontal example fits its content. CSS sizing lets the area work in flex and grid layouts and on narrow screens.

## Styling and options

The default 10 px scrollbar includes a 1 px transparent inner border and 1 px of padding, leaving a 7 px visible thumb. The fully rounded thumb uses `bg-border` and retains its color on hover. Its length scales with the content down to `minThumbSize` (18 px). Measurements account for track borders and padding so the thumb reaches the end of the track.

`type="auto"` is the new default and matches shadcn by showing the scrollbar on overflow. `always` keeps the same behavior. `hover` shows it on hover, scroll, or drag. `scroll` shows it on scroll or drag. `scrollHideDelay` sets the hide delay (600 ms). Use `0` to remove the extra wait. `forceMount` keeps the part in the layout even without overflow. An invisible thumb ignores events. `disabled` turns off custom scrollbars while preserving native scrolling and content colors.

`dir="rtl"` moves the vertical scrollbar and corner to the left. Without dir, the initial direction comes from the parent. Bind `[dir]` for dynamic changes. Track clicks and dragging use logical offsets, with zero on the right in RTL. The corner reserves no space for a missing scrollbar.

## Accessibility and native scrolling

`ui-scroll-area-viewport` is the scrolling element and receives `tabindex="0"`. Give it `aria-label` or `aria-labelledby` to create a named `role="region"`. Use `tabindex="-1"` when a composite widget manages focus. The keyboard focus outline follows shadcn. Keyboard scrolling, wheel input over content, trackpad scrolling, touch inertia, and scroll events remain native. Wheel events over the track or thumb scroll the associated viewport, accounting for RTL and pixel, line, or page units. At a boundary, scrolling can continue on the parent. Ctrl+wheel keeps browser zoom. Removing the scrollbar removes its local nonpassive listener. `overscrollBehavior="contain"` confines scrolling to the area. `auto` allows it to continue on the page.

`#viewport="uiScrollAreaViewport"` exposes `focus(options?)` and `getViewportElement()` for native `scrollTo` / `scrollIntoView` calls. The root `#area="uiScrollArea"` exposes `scrollViewportTo(orientation, value)`, which checks for a finite number and clamps it to the available range.

On Viewport, `--scroll-area-overflow-x-start`, `--scroll-area-overflow-x-end`, `--scroll-area-overflow-y-start`, and `--scroll-area-overflow-y-end` report distances to the logical edges in pixels. Use them for gradient masks. Metrics and thumb positions update at most once per frame. Unchanged dimensions produce no new signal value. One ResizeObserver watches the viewport and content, with one additional observer per scrollbar. Teardown cancels the animation frame and hide timer, disconnects observers, and releases pointer capture. Scrolling stays native throughout.

## Migrating from earlier iEX UI versions

The default changed to `auto` from `hover`. Set `type="hover"` for the previous behavior. Viewport now scrolls its own host, so focus, accessible naming, padding, and scrollTo all target the same DOM element. The `.ui-scroll-area-viewport` selector, public composition, and `getViewportElement()` remain available. Put ordinary content padding on an inner block so the thumb runs along the outer edge.
