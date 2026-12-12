# Separator

A horizontal or vertical divider. Import it from `@ui/components/separator`.

```html
<ui-separator class="my-4" />

<div class="flex items-center gap-4">
    <span>Overview</span>
    <ui-separator orientation="vertical" decorative />
    <span>Settings</span>
</div>

<hr uiSeparator class="my-6" />
```

## API

`UiSeparatorComponent` supports both `ui-separator` and `[uiSeparator]`.

| Input | Type | Default |
| --- | --- | --- |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` |
| `decorative` | `boolean` | `false` |
| `class` | `string` | `''` |

The divider exposes `data-slot="separator"`, `data-orientation`, and either `data-horizontal` or `data-vertical`. A horizontal line spans the full width and is 1 px high. A vertical line is 1 px wide and uses `self-stretch` to stretch across the flex container's cross axis. The parent needs no fixed height. For a standalone vertical line, supply a height such as `class="h-8"`.

`bg-border` follows the theme. Custom classes take precedence. The component preserves margins. Use `class="my-4"` or apply `space-y-4` or `gap-4` to the parent for spacing on both sides. Tailwind's reset removes the browser's default `hr` margins, and `border-0` keeps the line at 1 px.

## Semantics and compatibility

The default line has `role="separator"` and the corresponding `aria-orientation`. Setting `decorative` applies `role="presentation"` and `aria-hidden="true"` and removes orientation from the accessibility tree. The divider has no focus behavior or event handlers.

**Earlier releases set `decorative` to `true` by default.** The default now follows Base UI semantics. Set `decorative` explicitly for purely visual lines. Selectors and orientation options remain unchanged.

## Source

The implementation follows [shadcn/ui Base Separator](https://ui.shadcn.com/docs/components/base/separator) and [Base UI Separator](https://base-ui.com/react/components/separator) at revision `3ba91b1cc83e1bbe4ab35a422ff2a694849c5048`. A native Angular selector replaces `render`. See [LICENSE.upstream.md](./LICENSE.upstream.md) for attribution.
