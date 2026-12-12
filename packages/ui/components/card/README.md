# Card

Card follows the layout and styling of shadcn/ui Base Nova. Import all seven parts from `@ui/components/card`.

```html
<article uiCard class="w-full max-w-sm" aria-labelledby="project-title">
    <ui-card-header>
        <h3 uiCardTitle id="project-title">Project</h3>
        <ui-card-description>Recent activity in this workspace.</ui-card-description>
        <ui-card-action><button uiButton variant="link">Open</button></ui-card-action>
    </ui-card-header>
    <ui-card-content>12 active tasks.</ui-card-content>
    <ui-card-footer><button uiButton>Continue</button></ui-card-footer>
</article>
```

## Parts and API

| Part | Selectors | Purpose |
| --- | --- | --- |
| `UiCardComponent` | `ui-card`, `[uiCard]` | Root with `size="default"` or `size="sm"` |
| `UiCardHeaderComponent` | `ui-card-header`, `[uiCardHeader]` | Grid for the title, description, and action |
| `UiCardTitleComponent` | `ui-card-title`, `[uiCardTitle]` | Title, 16 px by default or 14 px for sm |
| `UiCardDescriptionComponent` | `ui-card-description`, `[uiCardDescription]` | Description in a secondary color, 14 px |
| `UiCardActionComponent` | `ui-card-action`, `[uiCardAction]` | Second column spanning both header rows |
| `UiCardContentComponent` | `ui-card-content`, `[uiCardContent]` | Main content |
| `UiCardFooterComponent` | `ui-card-footer`, `[uiCardFooter]` | Footer with a background and divider |

All parts accept `class` and preserve native attributes, event handlers, and `data-slot`. The `cn` helper gives your utilities precedence. Card adds no interactive role or button behavior. For semantic headings, use `[uiCardTitle]` on `h2` through `h6`. Place Angular components such as `[uiCard]` and `uiButton` on different elements.

## Dimensions, spacing, and borders

The shared `--card-spacing` is `1rem` for `default` and `0.75rem` for `sm` (16 and 12 px at the default root font size). It controls the root’s vertical padding, gaps between sections, horizontal padding in the header and content, and all footer padding.

```html
<ui-card size="sm">...</ui-card>
<ui-card class="[--card-spacing:1.5rem]">...</ui-card>
<ui-card [style.--card-spacing]="spacing + 'px'">...</ui-card>
```

The root uses `rounded-xl`, `bg-card`, `text-card-foreground`, `ring-1 ring-foreground/10`, and `overflow-hidden`. The footer uses `border-t bg-muted/50` and removes bottom padding from its direct parent card. A header with `border-b` automatically gets bottom padding. The title uses medium weight and `leading-snug`. The description uses regular `text-sm` text.

Make sections direct children of the card and place the title, description, and action directly inside the header. Use `ng-container` for conditional content without a DOM wrapper. A nested footer leaves the outer card’s padding intact. Title size comes from the nearest card, and a nested card starts with its own default spacing.

## Images and full-width content

When the first direct child is an `img`, the root removes its top padding and clips the image to the card’s corners. Set `alt`, explicit dimensions, and `object-cover` to avoid layout shifts during loading.

```html
<ui-card>
    <img src="/cover.jpg" alt="Project cover" width="640" height="360" class="aspect-video w-full object-cover" />
    <ui-card-header><h3 uiCardTitle>Project</h3></ui-card-header>
    <ui-card-footer>Actions</ui-card-footer>
</ui-card>
```

Use `-mx-(--card-spacing)` inside the content to extend a section to both edges. When it meets the footer, add `-mb-(--card-spacing)` to the content. Limit scrolling to the relevant section, for example with `max-h-48 overflow-y-auto`. Card adds no scrollbar of its own.

## Responsive layouts and migration

Set the width where you use Card, typically with `w-full max-w-sm`. For multiple actions on narrow screens, add `flex-wrap gap-2` to the footer. `dir="rtl"` mirrors the action grid and text. Colors follow the light or dark iEX UI theme. Card uses no timers, measurements, event handlers, or built-in animations.

Compared with the previous Card, padding drops from 24/16 to 16/12 px. A thin ring replaces the border and shadow. The footer gains a background, divider, and vertical padding. These changes follow current shadcn styles. Restore the old density with `--card-spacing`. Component names and existing selectors still work.

## Source

The design follows the [Card documentation](https://ui.shadcn.com/docs/components/base/card), [Base source](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/card.tsx), and [Nova styles](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/styles/style-nova.css) at revision `3ba91b1cc83e1bbe4ab35a422ff2a694849c5048`. Examples cover forms, sm sizing, spacing, full-width content, images, and RTL.

Standalone Angular components provide the same composition as the React version. Footer and action selectors target direct children to support nesting. Tokens and fonts come from the iEX UI theme. The license for the adapted styling is in [LICENSE.upstream.md](./LICENSE.upstream.md).
