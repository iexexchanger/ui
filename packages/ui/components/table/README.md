# Table

A semantic HTML table with a shared palette, three densities, logical alignment, and optional accessible scrolling. Rows and cells stay native. The directives add no wrappers inside `table`.

## Parts

| Public API | Element | Purpose |
| --------------------------- | ------------------------- | ------------------------------------- |
| `UiTableDirective` | `table[uiTable]` | Density and sticky header |
| `UiTableHeaderDirective` | `thead[uiTableHeader]` | Header section |
| `UiTableBodyDirective` | `tbody[uiTableBody]` | Data rows |
| `UiTableFooterDirective` | `tfoot[uiTableFooter]` | Totals |
| `UiTableRowDirective` | `tr[uiTableRow]` | Hover and controlled selection |
| `UiTableHeadDirective` | `th[uiTableHead]` | Native row or column header |
| `UiTableCellDirective` | `td[uiTableCell]` | Data cell |
| `UiTableCaptionDirective` | `caption[uiTableCaption]` | Accessible table caption |
| `UiTableContainerComponent` | `ui-table-container` | Horizontal scrolling |

Import the parts you need from `@ui/components/table`. Each accepts `class` so custom utilities can override the default styles.

```html
<ui-table-container aria-label="October invoices">
    <table uiTable density="default">
        <caption uiTableCaption>Open invoices</caption>
        <thead uiTableHeader>
            <tr uiTableRow>
                <th uiTableHead scope="col">Invoice</th>
                <th uiTableHead scope="col" align="numeric">Amount</th>
            </tr>
        </thead>
        <tbody uiTableBody>
            @for (invoice of invoices(); track invoice.id) {
            <tr uiTableRow [selected]="selectedIds().includes(invoice.id)">
                <th uiTableHead scope="row">{{ invoice.id }}</th>
                <td uiTableCell align="numeric">{{ invoice.amount }}</td>
            </tr>
            }
        </tbody>
        <tfoot uiTableFooter>
            <tr uiTableRow>
                <td uiTableCell>Total</td>
                <td uiTableCell align="numeric">750.00</td>
            </tr>
        </tfoot>
    </table>
</ui-table-container>
```

## Sizing and styling

`density="compact" | "default" | "comfortable"` sets vertical cell padding to 6/8/12 px respectively. Horizontal padding is 12 px. Text is 14 px with a 20 px line height. Row height follows content. Density leaves embedded fields and buttons at their own sizes. Override the inherited `--ui-table-cell-padding-y` variable locally through `class`.

Both `th` and `td` accept `align="start" | "center" | "end" | "numeric"`. Start and end follow `dir`. Numeric alignment applies `text-align: end` and `tabular-nums`. If bidirectional reordering would disrupt a numeric string, put `dir="ltr"` on the content itself.

Text follows native table wrapping rules by default. Use `class="whitespace-nowrap"` to keep content on one line. To wrap long unbroken values, set `table-fixed` on the table and `break-words whitespace-normal` on the cell. Set a minimum table width with `min-w-*` to scroll inside the container. Column widths, `colspan`, `rowspan`, `colgroup`, custom links, and controls retain native behavior.

`[selected]` highlights a row using `data-selected` and the semantic `muted` background. Your application stores selected IDs and supplies a checkbox or other action. Table adds no row tabindex, grid role, or aria-selected.

`stickyHeader` pins `thead > tr > th` to the top of the nearest scroll container. The example below uses vertical scrolling.

```html
<ui-table-container aria-label="Activity log" class="max-h-64 rounded-lg border">
    <table uiTable stickyHeader class="min-w-[600px]">…</table>
</ui-table-container>
```

The header surface uses `background`. Selected rows, the footer, borders, and the focus ring share semantic tokens and support dark mode. The header sticks within the nearest scroll region, even when the page scrolls independently.

## Accessibility, sorting, and focus

Table preserves native `caption`, `scope="col"`, `scope="row"`, `headers`, `aria-describedby`, and `[attr.aria-sort]`. Set `scope` explicitly for clear relationships in simple tables. Multilevel tables can supply their own `id`/`headers` pairs. The table retains its native role.

Your application handles sorting. Place a native button inside `th`, reorder the data, and update `[attr.aria-sort]="direction"` at the same time (`ascending`, `descending`, `none`, or `other`). Table announces sorting only when you supply the attribute.

The container joins the tab order and receives `role="region"` only when it overflows on at least one axis **and** has a nonempty `aria-label` or `aria-labelledby`. Ensure the referenced label ID exists. Without a name or overflow, the container keeps `tabindex="-1"` and adds no tab stop. When the container has focus, Left/Right and Up/Down scroll the corresponding axis by 40 px, capped at the visible extent. PageUp/PageDown scroll one viewport height. Home/End move to the vertical start/end or, without vertical overflow, the logical horizontal edges. These handlers also enable keyboard scrolling in WebKit. They leave nested links, fields, buttons, modified keys, text selection, and canceled events alone. The focus ring sits inside the scroll region.

SSR renders the native structure without measurements or observers. After hydration the container checks its geometry. ResizeObserver notifications and content changes share one requestAnimationFrame. Each measurement reads at most four container metrics (scrollWidth/clientWidth/scrollHeight/clientHeight), regardless of row count. Teardown disconnects observers and cancels the pending frame.

The component supplies styles and native table semantics. Implement sorting, filtering, pagination, and virtualization in your application.
