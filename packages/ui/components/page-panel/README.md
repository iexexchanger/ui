# Page Panel

Keep a filter or an editor inline while there is room. On a narrower page, the same controls
move into a Drawer portal with a labeled trigger and a close button.

## Installation

Run these commands in the Angular workspace you initialized with `@iexexchanger/ui-cli`.

```bash
pnpm exec iex-ui add page-panel
pnpm install
```

Import `UiPagePanelComponent` from `@ui/components/page-panel`. The component also works inside
the optional `filters` and `details` slots of `ui-page`.

```ts
readonly filtersOpen = signal(false);
readonly search = signal('');
```

```html
<ui-page-panel kind="filters" title="Filter documents" [(open)]="filtersOpen">
    <label>
        Document title
        <input #query type="search" [value]="search()" (input)="search.set(query.value)" />
    </label>
    @if (filtersOpen()) {
        <button type="button" (click)="filtersOpen.set(false)">Show results</button>
    }
</ui-page-panel>
```

## Keyboard

Press Enter or Space on the compact trigger to open the panel. Tab and Shift+Tab move
between controls inside the overlay. Escape closes the topmost overlay first. Closing
the panel returns focus to its trigger. Inline controls follow the page's tab order.

## Presentation

The host measures its own width after hydration. Give it the full space available for the
page, including when embedding it in a wide desktop window. SSR renders inline content.

| Available width           | `kind="filters"` | `kind="details"` (default)    |
| ------------------------- | ---------------- | ----------------------------- |
| Below 640 CSS pixels      | Bottom drawer    | Fullscreen dialog             |
| 640 to 1023 CSS pixels    | Inline           | Side sheet at the logical end |
| 1024 CSS pixels and above | Inline           | Inline                        |

Change these boundaries with the `mobile` and `desktop` settings of `provideUiLayout`.
The panel uses the nearest provider. Its `data-presentation` attribute reports `inline`,
`drawer`, `sheet` or `fullscreen`.

## State and accessibility

- Supply a descriptive, localized `title`. It labels the inline section, compact trigger and dialog.
- `[(open)]` controls the overlay and starts false. The trigger, Escape and the close button
  update this model. Fullscreen mode disables swipe dismissal. Inline content remains visible
  regardless of the model. Resizing preserves the choice for the next compact presentation.
- The projected controls belong to your view and retain their native identity. Keep record
  selection and drafts in application state when you replace a record or remove a panel.
- The compact dialog lives outside the page form. Put a complete native form inside the
  panel or associate mounted fields with an explicit form ID. A closed compact panel does
  not keep its inputs in the document. Keep any values required on submission in the form model.
- Use `--ui-page-panel-gap` for the inline heading gap and `--ui-page-panel-padding` for the
  space around the scrolling content.
