# Marker

A system entry in a feed can show a status, a note, a row with a bottom border, or a labeled divider. Import Marker from `@ui/components/marker`.

```html
<ui-marker>
    <ui-marker-icon><ui-icon [icon]="checkIcon" /></ui-marker-icon>
    <ui-marker-content>Changes saved</ui-marker-content>
</ui-marker>

<ui-marker variant="border">
    <ui-marker-content>Updated 5 minutes ago</ui-marker-content>
</ui-marker>

<ui-marker variant="separator">
    <ui-marker-content>Today</ui-marker-content>
</ui-marker>
```

## Parts and API

| Part | Selectors | Inputs |
| ------------------------ | ---------------------------------------- | -------------------------------------------------------- |
| UiMarkerComponent        | `ui-marker`, `[uiMarker]`                | `variant: 'default' \| 'border' \| 'separator'`, `class` |
| UiMarkerIconComponent    | `ui-marker-icon`, `[uiMarkerIcon]`       | `class`                                                  |
| UiMarkerContentComponent | `ui-marker-content`, `[uiMarkerContent]` | `class`                                                  |

The default variant is `default`. The parts expose `data-slot="marker"`, `marker-icon`, and `marker-content`. The root also exposes `data-variant`. The `markerVariants({ variant, className })` factory produces styles outside Angular and leaves its arguments unchanged.

Standard text is 14 px, the gap is 8 px, and the minimum height is 16 px. The bottom border sits 8 px below the text. Text and line colors come from theme tokens. Each part accepts custom classes and resolves conflicts through `cn`.

## Links, buttons, and accessibility

```html
<a uiMarker routerLink="/files">
    <ui-marker-content>Open files</ui-marker-content>
</a>

<button uiMarker type="button" (click)="markRead()">
    <ui-marker-content>Mark as read</ui-marker-content>
</button>

<ui-marker role="status">
    <ui-marker-icon><ui-spinner size="sm" /></ui-marker-icon>
    <ui-marker-content class="shimmer">Preparing a reply…</ui-marker-content>
</ui-marker>
```

Native selectors replace polymorphic `render`. Links keep `href`/`RouterLink`, and buttons keep `type`, `disabled`, and their handlers. Avoid placing two Angular components, such as `uiButton` and `uiMarker`, on the same element.

Static entries get no interactive role or tabindex. Give a dynamic status `role="status"`. A labeled divider needs no `role="separator"` because the lines are decorative and the caption should read as ordinary text. The icon area has `aria-hidden="true"`. Provide `aria-label` for an entry without visible text.

## Icons and responsive layout

Place the icon beside the text or use `class="flex-col"` on the root to stack it above the text. At the default font size, the icon box measures 16 × 16 px. Denser Font Awesome glyphs occupy 12 × 12 px inside that box. The examples use Lucide. Both the box and glyph scale with text size. An explicit `size-*` class on the SVG preserves your custom size.

Long divider captions shrink and wrap on narrow screens. Logical spacing supports RTL. The components use no event handlers, DOM observers, or timers.

## Text shimmer

Apply `shimmer` to MarkerContent to animate a gradient across the text. The animation ships with the component styles and requires no separate package.

```html
<ui-marker-content
    class="shimmer"
    style="--shimmer-duration: 3s; --shimmer-spread: 32px; --shimmer-angle: 15deg"
>
    Processing data…
</ui-marker-content>
```

The defaults are `--shimmer-duration` (2s), `--shimmer-spread` (3ch + 40px), `--shimmer-angle` (20deg), and `--shimmer-color` (a theme-aware color). Use `shimmer-once`, `shimmer-reverse`, and `shimmer-none` to control repetition and direction. RTL reverses the animation. `prefers-reduced-motion` disables motion and keeps all text readable. CSS variables replace the external package's dynamic utilities such as `shimmer-duration-*`. These styles apply only to MarkerContent.

## Source

Marker follows [shadcn/ui Base Marker](https://ui.shadcn.com/docs/components/base/marker), the `base-rhea` style, the [Marker source](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/marker.tsx), and the [shimmer utility](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/packages/shadcn/src/tailwind.css) at revision `3ba91b1cc83e1bbe4ab35a422ff2a694849c5048`.

The Angular version preserves the variants, anatomy, semantics, and composition examples. Angular selectors replace React render. Long labels wrap, spacing follows text direction, and Font Awesome glyphs have an optical size adjustment. The iEX UI theme supplies colors and typography. See [LICENSE.upstream.md](./LICENSE.upstream.md) for the license.
