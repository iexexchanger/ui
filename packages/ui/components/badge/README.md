# Badge

Use a Badge for a short status, category, or link. Import the component and its class factory from `@ui/components/badge`.

```html
<ui-badge>Active</ui-badge>
<ui-badge variant="secondary">Processing</ui-badge>
<ui-badge variant="destructive">Error</ui-badge>
<ui-badge variant="outline">Draft</ui-badge>
<ui-badge variant="ghost">Category</ui-badge>
<a uiBadge variant="link" href="/updates">Updates</a>
```

## Variants and dimensions

Choose from `default`, `secondary`, `destructive`, `outline`, `ghost`, and `link`. The pill is 20 px tall with 12 px text and a 4 px gap at the default root font size. Dimensions scale with the root font, and colors follow the theme’s semantic tokens.

`destructive` pairs colored text with a translucent background. `outline` keeps the background transparent. For `default`, `secondary`, `destructive`, and `outline`, only native links change color on hover. `ghost` and `link` have their own hover states. Keyboard focus shows a 3 px ring. Setting `aria-invalid="true"` applies the error border and ring color.

Badges keep their width and text on one line by default. Let groups wrap with utilities such as `flex flex-wrap gap-2`. For long user-supplied text, opt into wrapping with `class="h-auto max-w-full whitespace-normal break-words"`.

## Native elements

Existing templates can keep using `ui-badge`. Apply `uiBadge` directly to a `span`, `a`, or another element to avoid a wrapper.

```html
<a uiBadge routerLink="/orders" fragment="pending" variant="secondary">
    Pending
</a>
<span uiBadge variant="outline" aria-label="Open requests: 3">3</span>
```

Use a real `a` for navigation. The `link` variant only changes the appearance, so a `span` remains noninteractive. Native attributes, event handlers, and `RouterLink` keep their usual behavior. For an action, use `button uiBadge type="button"` with the native `disabled` attribute. Badge has no separate disabled input. Angular allows only one component per element, so keep `uiBadge` and components such as `uiButton` on separate elements.

## Icons, loading, and colors

```html
<ui-badge variant="secondary">
    <ui-icon [icon]="verifiedIcon" data-icon="inline-start" aria-hidden="true" />
    Verified
</ui-badge>
<ui-badge variant="outline">
    Bookmarked
    <ui-icon [icon]="bookmarkIcon" data-icon="inline-end" aria-hidden="true" />
</ui-badge>
<ui-badge variant="secondary" role="status">
    <ui-spinner size="xs" data-icon="inline-start" aria-hidden="true" />
    Creating
</ui-badge>
<ui-badge class="bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
    Information
</ui-badge>
```

A direct SVG child and the `ui-icon` slot measure `1em` relative to the badge text, or 12 × 12 px by default. Font Awesome artwork fills 5/6 of the slot (10 × 10 px) and stays centered. At a 10 px font size, Lucide icons measure 10 px and Font Awesome icons about 8.33 px.

`inline-start` and `inline-end` reduce padding on the corresponding side from 8 to 6 px. These sides mirror automatically in RTL. Give standalone icons a compact size, such as `size="xs"` on Spinner. Badge imports no icon set. The examples use Lucide.

`class` merges with the base utilities through `cn` and can override color, size, or display. Outside Angular, `badgeVariants({ variant, className })` returns the same class string and leaves its readonly options unchanged.

Color and ring transitions last 150 ms unless `prefers-reduced-motion` is enabled. Content width changes immediately. Badge needs no timers, event handlers, or DOM observers.

## Source and Angular adaptation

The implementation follows [shadcn/ui Base Badge](https://ui.shadcn.com/docs/components/base/badge) in the `base-nova` style and the [source](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/badge.tsx) at revision `3ba91b1cc83e1bbe4ab35a422ff2a694849c5048`. Styling was checked against the [Nova stylesheet](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/styles/style-nova.css) and examples covering variants, icons, loading, links, colors, and RTL.

The React `render` prop maps to the native Angular selector `[uiBadge]` without a React runtime. Logical padding supports RTL. The icon slot scales with the font, with smaller optical sizing for Font Awesome. Only colors and shadow transition, avoiding `transition-all` and respecting reduced motion. The iEX UI theme supplies tokens and typography.

The license for the adapted styles is in [LICENSE.upstream.md](./LICENSE.upstream.md).
