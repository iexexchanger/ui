# Command

Project `ui-command-item` elements for custom templates, shortcuts, and labeled groups. For many actions with a common layout, enable `virtualScroll` and supply `items`. Focus remains in the search field. The list renders the visible rows plus a small buffer on either side.

```html
<ui-command virtualScroll [items]="actions" (selected)="run($event)">
    <ui-command-input aria-label="Find an action" />
    <ui-command-list>
        <ui-command-empty>No matching command</ui-command-empty>
    </ui-command-list>
</ui-command>
```

`UiCommandOption` accepts a string or an object with a unique `value`, a `label`, and optional `keywords`, `group`, and `disabled`. Virtual rows are 2 rem high. The group precedes the label. Listen to `selected` on the root for the virtual command value. In a regular list, listen to `selected` on each item.

- Arrow keys move between enabled commands. Home and End jump to the ends of the list. Enter runs the command. Set `[loop]="false"` to disable wrapping.
- Virtual search checks keywords, value, visible label, and group. Supply a new array when data changes. Virtual mode rejects duplicate values.
- A custom `filter` receives the value, normalized query, and a copy of the keywords. A positive result keeps the row in its current position.
- For external search, combine `[(search)]` with `[shouldFilter]="false"`.
- The search index updates when metadata changes. Regular rows reflect reordering before the next keyboard action without continuous DOM scans.
