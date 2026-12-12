# Spinner

A loading indicator with [shadcn/ui Base Nova Spinner](https://ui.shadcn.com/docs/components/base/spinner) sizing and behavior. The reference uses a rotating 16 px icon with `role="status"`. iEX UI uses Lucide's `LoaderCircle`. See `LICENSE.upstream.md` for the design license.

## Getting started

Add `UiSpinnerComponent` from `@ui/components/spinner` to your component's `imports`.

```html
<ui-spinner />
<ui-spinner class="size-6 text-primary" aria-label="Loading report" />

<button uiButton disabled>
    <ui-spinner decorative data-icon="inline-start" />
    Sending
</button>

<ui-badge variant="outline">
    <ui-spinner size="xs" decorative data-icon="inline-start" />
    Processing
</ui-badge>

<ui-input-group>
    <input uiInputGroupInput aria-label="Searching documents" />
    <ui-input-group-addon align="inline-end">
        <ui-spinner label="Searching documents" />
    </ui-input-group-addon>
</ui-input-group>
```

The spinner inherits the text color. `class="size-*"` resizes the root and inner SVG, including inside Button, Badge, Input Group, and Empty. When `showLabel/showValue` adds text, the `size` input sizes the icon and the full line determines the root dimensions.

## Size, accessibility, and icon

| Option | Default | Purpose |
| --- | --- | --- |
| `size` | `default` | `xs` 12 px, `sm/default` 16 px, `md` 20 px, `lg` 24 px, `xl` 32 px, `2xl` 40 px |
| `class` | `''` | Size, color, and responsive utilities |
| `icon` | `LoaderCircle` | `UiIcon` for indeterminate loading |
| `tone` | `current` | `current`, `primary`, `accent`, `muted`, `destructive` |
| `label` | `Loading` (localized) | Accessible loading label |
| `aria-label` | — | Overrides the accessible name without changing the visible text |
| `decorative`, `aria-hidden` | `false` | Hide the indicator from the accessibility tree |
| `showLabel` | `false` | Shows a label alongside the icon |
| `labelPosition` | `right` | `right` (end of the line, respecting RTL), `bottom`, or `overlay` |

Lucide icons render inside the SVG without registering an icon set. For example, use `refreshIcon = RefreshCw` from `@lucide/icons`.

```html
<ui-spinner [icon]="refreshIcon" label="Refreshing" />
```

You can project your own SVG. Apply `class="size-full"` to protect its dimensions from shared icon styles on a parent. Keep the projected graphic decorative and unfocusable. Spinner handles rotation.

```html
<ui-spinner class="size-6" label="Loading">
    <svg class="size-full" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
        <path d="M4 12a8 8 0 0 1 8-8" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
</ui-spinner>
```

A standalone indicator gets `role="status"` and an accessible name. Inside a button or label that already describes loading, use `decorative` to avoid an extra role and duplicate announcement. Screen readers always ignore the graphic itself. Spinner never takes focus or receives `tabindex`.

## Additional iEX UI options

The `circle`, `dots`, `bars`, and `pulse` modes remain available. The default `circle` now hides the track unless `showTrack` enables it. Dots and bars scale to the available space without overflowing.

For determinate progress, set `value/max` or `percent`. An explicit `percent` takes precedence. Progress is clamped to 0–100. A nonnumeric value indicates indeterminate loading. A nonpositive or nonnumeric `max` falls back to 100.

```html
<ui-spinner [value]="uploaded()" [max]="total()" size="xl" showValue label="Uploading files" />
<ui-spinner [percent]="75" size="2xl" showValue labelPosition="overlay" label="Processing" />
```

Determinate mode uses `role="progressbar"` with `aria-valuemin/max/now/text`. Progress always appears as a stationary circle regardless of `variant`, including at 100%. The track appears automatically unless you set `showTrack`. Resetting `value/percent` to `null` removes progress attributes and restores rotation.

`showValue` displays the percentage. `valueFormatter` receives a typed `{ value, max, percent }` context and returns text for the visible label and `aria-valuetext`. A `computed` memoizes the result. `overlay` places the value inside the circle. Use `xl/2xl` for readability.

The previous `md` size remains available. The default is now 16 px. Set `size="md"` for the earlier 20 px size. Determinate progress and decorative modes extend the shadcn API while retaining the standard appearance.

## Animation and performance

Each rotation takes 1 second at a constant speed. The label stays in place. Circular progress uses a 150 ms transition. `prefers-reduced-motion` disables all animations and the progress transition while keeping the indicator visible.

Spinner uses `OnPush`, signal inputs, and `computed`. It requires no JavaScript timers, `requestAnimationFrame` loops, subscriptions, observers, or DOM measurements. The template avoids `window` and supports server rendering.

See the examples at `/foundations#spinner-examples`.
