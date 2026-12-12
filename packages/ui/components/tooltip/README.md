# Tooltip

Visual hints with [shadcn/ui Base Nova Tooltip](https://ui.shadcn.com/docs/components/base/tooltip) styling and [Base UI Tooltip](https://base-ui.com/react/components/tooltip) behavior. The design follows the official `base-nova/tooltip.json` registry item. See `LICENSE.upstream.md` for the license.

## Getting started

Add `UiTooltipProviderComponent`, `UiTooltipComponent`, `UiTooltipTriggerDirective`, and `UiTooltipContentComponent` from `@ui/components/tooltip` to your component's `imports`. A good place for Provider is around your application content.

```html
<ui-tooltip-provider>
    <ui-tooltip>
        <button uiButton uiTooltipTrigger variant="outline" aria-label="Add to library">
            Add to library
        </button>
        <ui-tooltip-content>Add to library</ui-tooltip-content>
    </ui-tooltip>
</ui-tooltip-provider>
```

| Part | Options |
| --- | --- |
| Provider | `delay=0`, `closeDelay=0`, `timeout=400`, and the legacy `delayDuration` |
| Root | `open: boolean \| null`, `(openChange)`, `defaultOpen=false`, `disabled=false`, `triggerId`, `defaultTriggerId`, `(triggerIdChange)`, `disableHoverablePopup=false` |
| Trigger | `delay`, `closeDelay`, `closeOnClick=true`, `tooltipDisabled=false`, and `tooltip` for an external trigger |
| Content | `side=top`, `align=center`, `sideOffset=4`, `alignOffset=0`, `collisionPadding=8`, `showArrow=true`, `class` |

Provider defaults to zero delay, matching shadcn. Without Provider, the Base UI delay of 600 ms applies. A button's `delay` overrides both the root and Provider. Within `timeout` of the previous tooltip, a neighboring tooltip opens immediately. Each Provider coordinates one open tooltip at a time.

The root retains `delay`, `delayDuration`, `closeDelay`, `disableHoverableContent`, and `triggerMode="click|both"` for existing iEX UI integrations. The standard shadcn behavior uses `triggerMode="hover"`. Negative delays clamp to zero. NaN and Infinity fall back to defaults.

## State and multiple triggers

`[(open)]` accepts an application signal. In controlled mode, the component requests a change through `openChange` and waits for the external value to update. `defaultOpen` applies once on creation.

Multiple buttons inside the root share one portal. To connect an external button, pass a reference to the root.

```html
<ui-tooltip #filesTooltip="uiTooltip">
    <button uiButton uiTooltipTrigger>Open files</button>
    <ui-tooltip-content>Open files</ui-tooltip-content>
</ui-tooltip>
<button uiButton uiTooltipTrigger [tooltip]="filesTooltip">Open files</button>
```

`triggerId` selects the active button by `id`. `(triggerIdChange)` reports the trigger chosen during interaction. `undefined` lets Tooltip choose automatically. `null` clears the anchor. `defaultTriggerId` selects the initial button with `defaultOpen`. Removing the active button closes the tooltip.

Angular template references replace React `render`/`createHandle`. This API anchors the panel to the button and omits React-specific `Viewport`, payload render callbacks, and `trackCursorAxis`.

## Keyboard, touch, and disabled buttons

Hover opens the tooltip after the pointer stops moving for the configured delay. Keyboard focus opens it immediately. Touch, pen input, and dragging with a mouse button held down bypass hover. Pressing dismisses the tooltip while preserving the button action or link navigation. Set `closeOnClick=false` to keep it open.

A safe pointer path lets users move between the trigger and content. Escape dismisses the top tooltip and keeps an enclosing dialog open. Outside presses and loss of focus also end the interaction.

A tooltip supplies a supplementary visual label. Its content has `aria-hidden`, never takes focus, and is not added automatically to `aria-describedby`. An icon-only control needs its own `aria-label` or visually hidden accessible text. Existing ARIA attributes stay intact. For essential descriptions or actions, use adjacent text, Popover, or Dialog. Interactive descendants inside a tooltip stay outside the tab order, including content added asynchronously.

Native disabled buttons cannot receive focus. Wrap the button in a focusable `span` as in the shadcn example.

```html
<ui-tooltip>
    <span uiTooltipTrigger tabindex="0" class="inline-flex" aria-label="Select a file to enable export">
        <button uiButton disabled>Export</button>
    </span>
    <ui-tooltip-content>Select a file</ui-tooltip-content>
</ui-tooltip>
```

The legacy `ui-tooltip-trigger` also works. It uses the actual projected button, or makes the wrapper focusable for text or a disabled button. This avoids nested buttons and extra tab stops.

## Styling and responsive behavior

The surface uses `bg-foreground/text-background`, 12 px text, 12×6 px padding, `rounded-md` corners, and a 320 px maximum width. It has no shadow or blur. The 10×10 px arrow has a 2 px radius and adjusts after the panel shifts near a viewport edge.

Supported sides are `top`, `right`, `bottom`, `left`, `inline-start`, and `inline-end`. Alignments are `start`, `center`, and `end`. The active trigger determines RTL, and the portal inherits its local theme. If space is limited, Tooltip chooses a fallback side and preserves edge padding. Long text wraps and the available height limits the panel.

The 150 ms entrance animates opacity, scale from 0.95, and an 8 px offset from the opening side. On close, interaction stops immediately and the DOM stays mounted for 150 ms. Reopening during exit cancels removal of the same portal. `prefers-reduced-motion` disables motion and the exit delay.

Tooltip uses signal inputs, `computed`, `OnPush`, and the shared CDK controller. Measurements run together in one frame without a continuous animation loop or persistent `will-change`. Closing or destroying the tooltip releases timers, observers, subscriptions, DOM references, and the temporary mouse listener. SSR creates no portal.

See the examples at `/foundations#tooltip-examples`.
