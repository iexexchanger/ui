# Responsive Overlay

One trigger opens a Popover in wide layouts and a modal Drawer in narrow layouts. This works well for filters and option pickers that share form values but need different layouts, headings, or scrolling regions.

## Installation

Run these commands in the Angular workspace you initialized with `@iexexchanger/ui-cli`.

```bash
pnpm exec iex-ui add responsive-overlay
pnpm install
```

Import `UiResponsiveOverlayComponent`, `UiResponsiveOverlayTriggerDirective`, and `UiResponsiveOverlayContentDirective` from `@ui/components/responsive-overlay`.

## A form with shared state

```ts
readonly filtersOpen = signal(false);
readonly search = signal('');
```

```html
<ui-responsive-overlay
    [(open)]="filtersOpen"
    [breakpoint]="1024"
    panelLabel="Filters"
    popoverAlign="start"
    popoverClass="w-80"
    drawerMaxHeight="85dvh"
>
    <button uiResponsiveOverlayTrigger type="button">Filters</button>

    <ng-template uiResponsiveOverlayContent let-mode>
        @if (mode === 'drawer') {
            <h2>Filters</h2>
        }
        <label>
            Search
            <input
                #query
                data-responsive-focus="search"
                [value]="search()"
                (input)="search.set(query.value)"
            />
        </label>
        <button type="button" (click)="filtersOpen.set(false)">Done</button>
    </ng-template>
</ui-responsive-overlay>
```

## Behavior

- With the default `widthSource="viewport"`, at viewport widths of `breakpoint` and above, the overlay uses Popover. Below that width, it uses Drawer. The default threshold is 768 CSS pixels.
- Set `widthSource="container"` for a sidebar or split pane. The smaller of the viewport width and the parent’s content width determines the presentation. Give the parent its own box. Only an open overlay observes the parent. Without ResizeObserver, opening the panel and changing the viewport width both trigger a measurement.
- The trigger retains its DOM node and native keyboard activation. `aria-expanded` and `aria-controls` reflect the panel state. The required `panelLabel` supplies the accessible name in both layouts.
- `[(open)]` tracks opening, Escape, outside dismissal, and programmatic changes. Resizing preserves the open state. On a normal close, the active primitive handles focus restoration.
- Set the same `data-responsive-focus` key on the actual focusable element in each layout. Keys must be unique within the template. If an input or textarea has focus when the screen rotates, the new layout restores focus and the selection range and direction. Elements without a key use the new layout's usual initial focus behavior.
- Store form values, search results, and selected items in your application's signals or forms. When the primitive changes, Angular creates a fresh view of the shared template. Resizing a closed panel creates no view. During a normal close, the view stays mounted until the portal is removed after the exit transition.
- SSR renders the trigger. The overlay chooses a layout and mounts an open portal after the first client render. This keeps the initial markup consistent during hydration, including when your application sets `[open]="true"`.

## Appearance

| Input | Purpose |
| --- | --- |
| `popoverClass`, `drawerClass` | Classes applied to the panels themselves |
| `popoverAlign` | `start`, `center`, or `end`. Defaults to `center`. |
| `popoverSideOffset` | Distance from the trigger in CSS pixels. Defaults to 4. |
| `drawerMaxHeight` | Maximum Drawer height, such as `85dvh` |
| `drawerShowHandle` | Controls handle visibility. Inherits the Drawer setting by default. |
| `drawerShowCloseButton` | Enables the built-in close button. Defaults to off. |

The template receives `'popover'` or `'drawer'` through `let-mode`. In the Drawer branch, import the standard Drawer components and directives into the consuming component to use parts such as `uiDrawerClose` and `ui-drawer-scrollable`.
