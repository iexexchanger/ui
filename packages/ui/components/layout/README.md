# Layout

Use flow primitives to compose a page inside an application shell, a split pane or a narrow
preview. The grid and split use CSS intrinsic sizing and adapt to the space their parent gives
them. The layout package has no overlay, icon or measurement dependencies.

## Installation

Run these commands in the Angular workspace you initialized with `@iexexchanger/ui-cli`.

```bash
pnpm exec iex-ui add layout
pnpm install
```

Import the standalone parts you use from `@ui/components/layout`. The following example uses
`UiPageComponent`, `UiPageHeaderComponent`, `UiFilterBarComponent`, `UiGridComponent`,
`UiSurfaceComponent`, `UiPageFooterComponent` and `UiSlotDirective`.

```html
<ui-page [empty]="documents().length === 0">
    <ui-page-header title="Documents" description="Drafts and published guides" />
    <ui-filter-bar aria-label="Filter documents" gap="sm">
        <label>
            Search
            <input #term type="search" (input)="query.set(term.value)" />
        </label>
    </ui-filter-bar>
    <ui-grid [columns]="3">
        @for (item of documents(); track item.id) {
            <ui-surface>{{ item.title }}</ui-surface>
        }
    </ui-grid>
    <ng-template uiSlot="empty">
        <p>No matching documents.</p>
    </ng-template>
    <ui-page-footer>
        <output>{{ documents().length }} documents</output>
    </ui-page-footer>
</ui-page>
```

## Composition

- `ui-stack` and `ui-page-content` arrange children vertically. `ui-container` centers the
  column within `--ui-container-max`, which defaults to 80rem.
- `ui-grid` fits up to `columns` tracks, two by default. Counts round down and stay between
  1 and 12. Each track aims for `--ui-grid-min`, initially 14rem. Below that width it fits the
  available space. Set `[responsive]="false"` to reserve the specified number of tracks.
- `ui-split` fits at most two equal panes and stacks them when two `--ui-split-min` widths
  plus a gap would overflow. The default minimum is 20rem per pane.
- `ui-flex` controls `direction`, `align`, `justify` and `wrap`. `ui-cluster` centers items on
  the cross axis and wraps them in source order. `ui-filter-bar` adds group semantics.
- `ui-section` groups related elements. Name it with `aria-label` or `aria-labelledby`.
  `ui-surface` adds theme colors, a border and `--ui-surface-padding`, initially 1rem.
- `ui-page-header` accepts `title` and `description`. Omit `title` and project a heading when
  the page belongs inside another heading hierarchy. Project actions beside the heading or
  install the optional `UiActionBarComponent` from `@ui/components/app-shell`.
- Every layout component accepts `gap`. Override `--ui-layout-gap-sm`, `--ui-layout-gap-md`
  or `--ui-layout-gap-lg` to adjust the scale. The defaults are 0.5rem, 1rem and 1.5rem.
  Each nested component selects its own size, initially `md`.

## Named sections

Use `ng-template uiSlot="filters" let-name` to declare a section. The implicit variable is a
typed `UiSlotName`. Only direct child templates participate and the first declaration of each
name wins. Nested pages own their own templates.

The page presents `ui-page-header`, `header`, `actions`, `ui-filter-bar`, `filters`, the body,
`details`, `footer` and `ui-page-footer` in that order. The body contains `content` followed by
ordinary projected children. When `empty` is true and an `empty` template exists, the page
displays it in place of the body. Body controls stay mounted, retain their values and leave
the tab order. Hidden inputs can still participate in native form submission.

Install `@iex-ui/page-panel` separately to move filters or details into compact overlays.
