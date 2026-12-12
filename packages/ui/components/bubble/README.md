# Bubble

A message surface with color variants, alignment, and reactions. Import it from `@ui/components/bubble` and use it on its own or inside `Message`.

```html
<ui-bubble-group>
    <ui-bubble variant="secondary">
        <ui-bubble-content>Hi! Take a look at the new design.</ui-bubble-content>
    </ui-bubble>
    <ui-bubble align="end">
        <ui-bubble-content>Thanks, I'm looking at it now.</ui-bubble-content>
        <ui-bubble-reactions side="bottom" align="end">👍 3</ui-bubble-reactions>
    </ui-bubble>
</ui-bubble-group>
```

## Parts and API

| Part | Selectors | Inputs |
| --- | --- | --- |
| `UiBubbleGroupComponent` | `ui-bubble-group`, `[uiBubbleGroup]` | `class` |
| `UiBubbleComponent` | `ui-bubble`, `[uiBubble]` | `variant`, `align`, `class` |
| `UiBubbleContentComponent` | `ui-bubble-content`, `[uiBubbleContent]` | `class` |
| `UiBubbleReactionsComponent` | `ui-bubble-reactions`, `[uiBubbleReactions]` | `side`, `align`, `class` |

Set `variant` to `default` (the default), `secondary`, `muted`, `tinted`, `outline`, `ghost`, or `destructive`. The surface’s `align` accepts `start` (the default) or `end`. Reactions default to `side='bottom'` and `align='end'`. Logical edges mirror in RTL.

Every part exposes a `data-slot`. The root also exposes `data-variant` and `data-align`, and reactions expose `data-side` and `data-align`. Use `bubbleVariants({ variant, className })` to get the classes without the Angular component.

The `base-rhea` style uses 14 px text with extra line height, 12 × 10 px padding, and a 24 px radius. The surface takes up to 80% of its parent’s width. The `ghost` variant can use 100% and has no background or padding. Custom classes can override these values. Long unbroken strings wrap within the viewport.

## Interactive content

```html
<ui-bubble variant="outline">
    <a uiBubbleContent href="/files/design">View design</a>
</ui-bubble>

<ui-bubble variant="tinted">
    <button uiBubbleContent type="button" (click)="openAttachment()">
        Project brief.pdf
    </button>
    <ui-bubble-reactions>
        <button uiButton size="xs" variant="ghost"
            [attr.aria-pressed]="liked()" aria-label="Like message"
            (click)="toggleReaction()">👍 {{ count() }}</button>
    </ui-bubble-reactions>
</ui-bubble>
```

The attribute selector preserves `href`, `RouterLink`, `type`, `disabled`, focus, and event handlers. Keep Angular components such as `uiButton` and `uiBubbleContent` on separate elements. Inside a form, set `type="button"` unless you intend to submit the form.

A static surface gets no interactive role or `tabindex`. Give icon-only reactions accessible names. Reactions extend beyond the surface, so leave space around it, for example with `class="mb-3"` on Bubble. The transparent wrapper keeps them visible. Bubble uses no observers, subscriptions, or timers.

## Source

The parts and variants come from [Bubble in the shadcn/ui repository](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/bubble.tsx) with the published `base-rhea` styling. Reactions use logical spacing for RTL. See [LICENSE.upstream.md](./LICENSE.upstream.md) for attribution.
