# Hover Card

A supplementary link preview styled after [shadcn/ui Base Nova Hover Card](https://ui.shadcn.com/docs/components/base/hover-card). Interaction follows [Base UI Preview Card](https://base-ui.com/react/components/preview-card). The official registry item is `base-nova/hover-card.json`. See `LICENSE.upstream.md` for the design license.

```html
<ui-hover-card [openDelay]="600" [closeDelay]="300">
    <a uiHoverCardTrigger href="/profile">Profile</a>
    <ui-hover-card-content>
        <h4 class="mb-1.5 font-medium">Alexander</h4>
        <p>You can also find these details on the profile page.</p>
    </ui-hover-card-content>
</ui-hover-card>
```

Add `UiHoverCardComponent`, `UiHoverCardTriggerDirective`, and `UiHoverCardContentComponent` from `@ui/components/hover-card` to your component's `imports`.

## State and placement

| Part | Options |
| --- | --- |
| Root | `open: boolean \| null`, `(openChange)`, `defaultOpen=false`, `disabled=false`, `openDelay=600`, `closeDelay=300` |
| Trigger | `delay: number \| null`, `closeDelay: number \| null`. A null value inherits the root delay. |
| Content | `side=bottom`, `align=center`, `sideOffset=4`, `alignOffset=4`, `collisionPadding=8`, `class` |

`[(open)]` accepts an application signal. In controlled mode, the root emits `openChange` and waits for the external value to change. `defaultOpen` applies once. Delays accept zero, clamp negative values to zero, and fall back to their defaults for NaN or Infinity.

Multiple links under one root share a panel and switch the active anchor. Removing the active link closes the card. The `top`, `bottom`, `left`, `right`, `inline-start`, and `inline-end` placements account for RTL and available space near the viewport edges.

## Interaction and accessibility

Mouse hover and visible keyboard focus open the preview after a delay. Briefly crossing a link leaves it closed. Touch and pen input bypass hover behavior. The link retains its native action and semantics.

The card stays open as the pointer crosses the gap to its content. During text selection, it remains open until the mouse button is released. Escape, link activation, and outside presses close the preview and cancel pending timers.

The preview provides supplementary visual information. The panel has `aria-hidden`, never receives focus, and keeps descendants out of the tab order, including content added asynchronously. Put essential information and actions on the destination page. Use Popover or Dialog for forms and required actions.

If your application changes `tabindex` while the card is open, the content stays out of the tab order until the card closes and restores the latest setting. Elements removed from the card immediately regain their original `tabindex`.

## Styling and lifecycle

The default card is 256 px wide with 10 px of padding, 14 px text, `rounded-lg` corners, `shadow-md`, and a `foreground/10` ring. Available space limits the maximum dimensions. Use `class` to customize width and appearance.

Both transitions last 100 ms and animate opacity and scale (0.95). The entry transition also moves 8 px from the opening side. The card unmounts after exit unless it reopens first. `prefers-reduced-motion` disables motion. The legacy `--radix-hover-card-*` CSS variables remain aliases for `--anchor-width`, `--available-height`, and `--transform-origin`.

The root uses signal inputs, `computed`, and `OnPush`. Hover Card and Dropdown Menu share CDK Overlay positioning and batch measurements into one frame. On close or teardown, Hover Card removes temporary mouse listeners, disconnects MutationObserver and ResizeObserver, and cancels scheduled frames and timers.

See `/overlays#hover-card-examples` for a profile preview, six placements, multiple links, external control, RTL, and a preview inside a dialog.
