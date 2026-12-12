# Collapsible

Show or hide a section with independent state, an accessible trigger, and optional animation. Import from `@ui/components/collapsible`.

```html
<ui-collapsible>
    <button uiButton uiCollapsibleTrigger variant="outline">Learn more</button>
    <ui-collapsible-content>
        <p>Additional information.</p>
    </ui-collapsible-content>
</ui-collapsible>
```

## Parts and state

| Part | Selectors | Inputs |
| ----------------------------- | -------------------------------------------------- | ------------------------------------------------ |
| UiCollapsibleComponent        | `ui-collapsible`, `[uiCollapsible]`                | `open`, `defaultOpen`, `disabled`, `id`, `class` |
| UiCollapsibleTriggerDirective | `[uiCollapsibleTrigger]`                           | `disabled`, `id`                                 |
| UiCollapsibleContentComponent | `ui-collapsible-content`, `[uiCollapsibleContent]` | `keepMounted`, `hiddenUntilFound`, `id`, `class` |

`defaultOpen=false` is read once at initialization. Omit `open` to let the component manage its state. The `open: boolean | null` input also selects local state when set to `null`. Passing a boolean gives control to the parent, which decides whether to accept each change request.

```html
<ui-collapsible [(open)]="detailsOpen">
    <button uiCollapsibleTrigger>Learn more</button>
    <ui-collapsible-content>Content</ui-collapsible-content>
</ui-collapsible>
```

`detailsOpen` can be a writable signal or a boolean property. With one-way `[open]` binding, handle `(openChange)` to update the value on activation.

`openChange` emits a boolean. Before it fires, `openChangeDetails` emits a `UiCollapsibleChangeEvent` with `open`, `reason: 'trigger-press' | 'none'`, `event: Event | null`, `trigger: HTMLElement | null`, `isCanceled`, and a `cancel()` method. Canceling prevents both the state change and the corresponding `openChange`.

The root exposes `toggle()`, `openCollapsible()`, `closeCollapsible()`, `requestOpenChange()`, `isOpen()`, `isDisabled()`, `getRootId()`, `getTriggerId()`, and `getContentId()`. Setting `disabled` blocks trigger interactions while allowing programmatic changes and external updates. Requesting the current state emits no duplicate events.

## Keyboard and accessibility

Prefer a native `button`. Its type defaults to `button`. The directive works with `uiButton` and respects both local and root disabled states. A disabled Collapsible trigger stays focusable with `aria-disabled` and ignores activation, even though a regular disabled UiButton leaves the tab order.

Custom HTML triggers get a button role and tab index. Enter activates on keydown. Space activates on release if focus stays on the trigger. Native buttons and UiButton keep their own keyboard handling. Calling `preventDefault()` in a click handler cancels the toggle. Link triggers expand the section without navigating to their href.

The trigger always reports `aria-expanded`. When a registered panel opens, `aria-controls` references its actual `id`. Each trigger gets a distinct ID.

When focus is inside a closing panel, it returns to the button that opened it. If that button is hidden or gone, another available button outside the panel takes focus. A nested close button would disappear, so it cannot be the return target. If the root closes and becomes disabled at once, the tabbable trigger receives focus and remains blocked through `aria-disabled`. Focus elsewhere stays put.

The panel has no implicit region role. Set `role` and `aria-labelledby` if needed. Hidden content cannot receive focus, and closing content becomes inert during the transition.

## Animation

Like the shadcn/ui wrapper, Collapsible has no default motion. Add `ui-collapsible-animated` for animated expansion and collapse.

```html
<ui-collapsible>
    <button uiButton uiCollapsibleTrigger variant="outline">Show details</button>
    <ui-collapsible-content class="ui-collapsible-animated">
        <div class="pt-3">
            <div class="rounded-lg border p-4">Content with space between it and the button.</div>
        </div>
    </ui-collapsible-content>
</ui-collapsible>
```

Height transitions take 240 ms with `cubic-bezier(0.2, 0, 0, 1)` easing. Apply padding and borders to an inner wrapper because panel padding would still take up space at zero height.

Use `--collapsible-panel-height` and `--collapsible-panel-width` for custom transitions or keyframes. These variables hold pixel values at transition boundaries and return to `auto` when the panel finishes opening, so nested panels, images, and dynamic text can resize naturally. The legacy `--ui-collapsible-content-height` alias remains available.

| Element | State attributes |
| ------- | --------------------------------------------------------------------------------------- |
| Root | `data-open`, `data-closed`, `data-disabled`, `data-starting-style`, `data-ending-style` |
| Trigger | `data-panel-open`, `data-open`, `data-closed`, `data-disabled` |
| Panel | `data-open`, `data-closed`, `data-disabled`, `data-starting-style`, `data-ending-style` |

`data-state="open|closed"` is also available. Phase attributes apply only at the corresponding transition boundaries. Waiting for animations to finish requires no additional state class.

An initially open panel skips its entrance animation. Rapid toggles reverse the standard CSS transition from the current height. A stale completion cannot remove reopened content. Only the panel’s own finite animations delay removal. Descendant animations and looping spinners do not. `prefers-reduced-motion` disables motion.

## Mounting and lazy creation

`keepMounted=false` removes the panel view after closing. `keepMounted=true` keeps it mounted but hidden, preserving local state such as form input.

Angular creates projected content in the parent’s context. To defer creating nested components and destroy them when closed, supply one direct `ng-template` child.

```html
<ui-collapsible-content>
    <ng-template>
        <app-expensive-details />
    </ng-template>
</ui-collapsible-content>
```

With `keepMounted`, Angular creates the template immediately and retains it after closing. Avoid mixing a template and regular content in one panel because the template takes precedence. The Angular host stays in the DOM with the hidden attribute and takes up no space.

Nested sections use their nearest Collapsible root and work independently. Set `keepMounted` on the outer panel to retain its nested tree while closed.

## Find in page

`hiddenUntilFound=true` takes precedence over keepMounted, preserves the DOM, and sets `hidden="until-found"`. A `beforematch` event reveals the panel without an entrance animation. The next normal close still runs the configured CSS transition.

```html
<ui-collapsible-content hiddenUntilFound>
    Text you can find with the browser's Find command.
</ui-collapsible-content>
```

During exit the panel has `inert` and `aria-hidden`. Once the browser hides it with `hidden="until-found"`, the component clears both attributes so the text is searchable again. If the root is disabled, the request is canceled, or the parent keeps `[open]="false"`, Collapsible restores `hidden` after the browser processes `beforematch`. Automatic reveal requires support for `hidden="until-found"`. The regular trigger works in all cases.

## Migration and sources

Existing selectors and two-way bindings still work. The defaultOpen input now initializes state once, `open` is an input instead of a ModelSignal, classes apply directly to the panel, and motion is optional. Replace `open.set()` with a root method or update your external model. For grid layouts, apply `class="col-span-full grid grid-cols-subgrid gap-2"` directly to the panel.

The implementation follows [shadcn/ui Base Collapsible](https://ui.shadcn.com/docs/components/base/collapsible), its [source](https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/registry/bases/base/ui/collapsible.tsx) at revision `c666d3cf934de461faf5ebfb24717cf06ab3bbd5`, and [Base UI Collapsible 1.9.0](https://github.com/mui/base-ui/blob/v1.9.0/packages/react/src/collapsible/panel/useCollapsiblePanel.ts). The [examples](https://ui.shadcn.com/docs/components/base/collapsible) cover a controlled order, basic disclosure, settings, nested folders, and RTL. In Angular, put `uiCollapsibleTrigger` on buttons. Angular handles projection and lazy view creation. In the examples, you can change the order language, select a file in Explorer, and inspect its declarations in Outline.

See [LICENSE.upstream.md](./LICENSE.upstream.md) for the upstream licenses.
