# Skeleton

A loading placeholder styled after [shadcn/ui Base Nova Skeleton](https://ui.shadcn.com/docs/components/base/skeleton). It follows the [original component](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/skeleton.tsx), the official `base-nova/skeleton.json` registry item, and the Avatar, Card, Text, Form, Table, and RTL examples. See `LICENSE.upstream.md` for the design license.

## Usage

```ts
import { UiSkeletonComponent } from '@ui/components/skeleton';
```

```html
<ui-skeleton class="h-5 w-25 rounded-full" />

<div class="flex items-center gap-4" aria-busy="true">
    <ui-skeleton class="size-10 shrink-0 rounded-full" />
    <div class="grid min-w-0 gap-2">
        <ui-skeleton class="h-4 w-37.5 max-w-full" />
        <ui-skeleton class="h-4 w-25 max-w-full" />
    </div>
</div>
```

In the consuming component's `imports`, add `UiSkeletonComponent`. Match the dimensions of the expected content. Giving the loading state and result the same height prevents neighboring elements from shifting.

## Styles and API

The default classes are `animate-pulse rounded-md bg-muted`. The standard Tailwind pulse takes 2 seconds, uses `cubic-bezier(0.4, 0, 0.6, 1)` easing, and reaches 0.5 opacity halfway through. Skeleton uses no animated filters or persistent `will-change`.

| Input | Type | Default | Purpose |
| --- | --- | --- | --- |
| `class` | `string` | `''` | Dimensions, background, shape, and extra classes |
| `animation` | `'pulse' \| 'none'` | `'pulse'` | Pulsing or static placeholder |
| `tone` | `'default' \| 'soft' \| 'strong'` | `'default'` | `bg-muted`, `bg-muted/50`, or `bg-foreground/10` |

`animation` and `tone` are iEX UI extensions retained for compatibility. Custom classes merge last. For example, `bg-primary/10` overrides the background and `rounded-full` overrides the radius. Colors follow the theme. The same animation works in RTL. `prefers-reduced-motion: reduce` disables the default pulse.

## Angular and accessibility

The component uses `input` for inputs, `computed` for styles, and `OnPush` for change detection. CSS handles all motion without synchronization effects, JavaScript timers, or observers. Use a `signal`, a `resource`, or Signal Forms state to show the placeholder through `@if`.

Each placeholder has `data-slot="skeleton"` and `aria-hidden="true"`. It is a decorative shape. Set `aria-busy` on the loading region. If loading needs an announcement, add one `role="status"` message outside the busy region. Keep interactive content outside Skeleton.

## Examples and migration

`/foundations#skeleton-examples` includes eight examples covering an avatar, card, text, form, table, RTL, tones, and switching from loading to content. Shared controls toggle the theme and pulse. The form reserves 40 px for each field. The table and rows fit the available width.

Standard styling replaces the earlier custom color and 2.1-second cycle. `.ui-skeleton` and `data-slot` remain available. Ordinary classes replace the internal `ui-skeleton--pulse` and `ui-skeleton--tone-*` modifiers. Use public inputs and `class` for overrides.

## Palette compatibility

`--ui-skeleton-base` sets the standard background and the base for the soft tone. It falls back to `--muted`. Custom background classes take precedence.
