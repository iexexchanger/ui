# Table

Present rows and columns in a native HTML table.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add table` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add table` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add table` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add table` | `bun install` |

Import from `@ui/components/table`.

## Anatomy

- `table[uiTable]` → [`UiTableDirective`](../../packages/ui/components/table/table.directive.ts)
- `thead[uiTableHeader]` → [`UiTableHeaderDirective`](../../packages/ui/components/table/table-header.directive.ts)
- `tbody[uiTableBody]` → [`UiTableBodyDirective`](../../packages/ui/components/table/table-body.directive.ts)
- `tfoot[uiTableFooter]` → [`UiTableFooterDirective`](../../packages/ui/components/table/table-footer.directive.ts)
- `tr[uiTableRow]` → [`UiTableRowDirective`](../../packages/ui/components/table/table-row.directive.ts)
- `th[uiTableHead]` → [`UiTableHeadDirective`](../../packages/ui/components/table/table-head.directive.ts)
- `td[uiTableCell]` → [`UiTableCellDirective`](../../packages/ui/components/table/table-cell.directive.ts)
- `caption[uiTableCaption]` → [`UiTableCaptionDirective`](../../packages/ui/components/table/table-caption.directive.ts)
- `ui-table-container` → [`UiTableContainerComponent`](../../packages/ui/components/table/table-container.component.ts)

## API

### UiTableDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes override the base table styles. For example, `table-fixed` enables fixed column layout. |
| density | input | import("@angular/core").InputSignal&lt;UiTableDensity&gt; | Sets vertical cell padding to 6 px for `compact`, 8 px for `default`, or 12 px for `comfortable`. Inherits the scoped table density when omitted. |
| stickyHeader | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Pins `th` cells in `thead` to the top of the nearest scroll region. An overflow container needs a height constraint for vertical scrolling. Off unless enabled by a scoped default. |

### UiTableHeaderDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes override the default utilities. Use standard CSS utilities to control column width and text wrapping. |

### UiTableBodyDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes override the default utilities. Use standard CSS utilities to control column width and text wrapping. |

### UiTableFooterDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes override the default utilities. Use standard CSS utilities to control column width and text wrapping. |

### UiTableRowDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes override the default utilities. Use standard CSS utilities to control column width and text wrapping. |
| selected | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Caller-controlled highlighting adds no selection behavior. The row keeps native table semantics without `tabindex` or `aria-selected`. |

### UiTableHeadDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes override the default utilities. Use standard CSS utilities to control column width and text wrapping. |
| align | input | import("@angular/core").InputSignal&lt;UiTableAlign&gt; | Logical `start` and `end` follow text direction. `numeric` pairs end alignment with `tabular-nums`. Explicit classes take precedence. |

### UiTableCellDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes override the default utilities. Use standard CSS utilities to control column width and text wrapping. |
| align | input | import("@angular/core").InputSignal&lt;UiTableAlign&gt; | Logical `start` and `end` follow text direction. `numeric` pairs end alignment with `tabular-nums`. Explicit classes take precedence. |

### UiTableCaptionDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes override the default utilities. Use standard CSS utilities to control column width and text wrapping. |

### UiTableContainerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes for the frame. Add a `max-h-*` constraint when needed for `stickyHeader`. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Accessible name of the scroll region. An empty string does not enable tab focus. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | References an existing label instead of naming the region directly. Callers must supply valid IDs. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Home`, `PageDown`, `PageUp`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/table-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid min-w-0 gap-12">
    <section class="min-w-0 space-y-4">
        <h3 class="text-xl font-semibold tracking-tight">Row actions</h3>
        <iex-table-actions />
    </section>
    <section class="min-w-0 space-y-4">
        <h3 id="table-demo-heading" class="text-xl font-semibold tracking-tight">
            Sticky header and row selection
        </h3>

        <div class="flex flex-wrap items-center justify-between gap-4">
            <div
                class="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-xl border p-1"
                role="group"
                aria-label="Table density"
            >
                @for (option of densities; track option) {
                    <button
                        uiButton
                        type="button"
                        variant="ghost"
                        class="flex-1 px-2 text-xs capitalize text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
                        size="sm"
                        [attr.aria-pressed]="density() === option"
                        (click)="density.set(option)"
                    >
                        {{ option }}
                    </button>
                }
            </div>
            <label class="inline-flex items-center gap-3 px-1 py-1 text-sm">
                <ui-switch [(checked)]="sticky" size="sm" aria-label="Sticky header" />
                Sticky header
            </label>
        </div>
        <ui-table-container
            aria-labelledby="table-demo-heading"
            class="rounded-xl border"
            [style.max-height.rem]="viewportHeight[density()]"
        >
            <table
                uiTable
                [density]="density()"
                [stickyHeader]="sticky()"
                class="min-w-[24rem] whitespace-nowrap"
            >
                <caption uiTableCaption class="sr-only p-0">October invoices in USD</caption>
                <thead uiTableHeader>
                    <tr uiTableRow>
                        <th uiTableHead scope="col" class="w-12">
                            <ui-checkbox
                                aria-label="Select all invoices"
                                [checked]="selected().length === invoices.length"
                                [indeterminate]="
                                    selected().length > 0 && selected().length < invoices.length
                                "
                                (checkedChange)="selectAll($event)"
                            />
                        </th>
                        <th uiTableHead scope="col">Invoice</th>
                        <th uiTableHead scope="col">Method</th>
                        <th uiTableHead scope="col" align="numeric" [attr.aria-sort]="sort()">
                            <button
                                uiButton
                                variant="ghost"
                                size="sm"
                                type="button"
                                class="-me-2"
                                (click)="toggleSort()"
                                aria-label="Sort invoices by amount"
                            >
                                Amount
                                <ui-icon [icon]="sortArrow()" aria-hidden="true" />
                            </button>
                        </th>
                    </tr>
                </thead>
                <tbody uiTableBody>
                    @for (invoice of sortedInvoices(); track invoice.id) {
                        <tr uiTableRow [selected]="selected().includes(invoice.id)">
                            <td uiTableCell>
                                <ui-checkbox
                                    [aria-label]="'Select invoice ' + invoice.id"
                                    [checked]="selected().includes(invoice.id)"
                                    (checkedChange)="selectInvoice(invoice.id, $event)"
                                />
                            </td>
                            <th uiTableHead scope="row" class="whitespace-nowrap">
                                {{ invoice.id }}
                            </th>
                            <td uiTableCell>{{ invoice.method }}</td>
                            <td uiTableCell align="numeric">
                                {{ currency.format(invoice.amount) }}
                            </td>
                        </tr>
                    }
                </tbody>
                <tfoot uiTableFooter>
                    <tr uiTableRow>
                        <td uiTableCell colspan="3">Total</td>
                        <td uiTableCell align="numeric">{{ currency.format(total) }}</td>
                    </tr>
                </tfoot>
            </table>
        </ui-table-container>
        <div class="flex min-h-8 flex-wrap items-center justify-between gap-2 text-sm">
            <p role="status" class="text-muted-foreground">
                {{ selected().length }} of {{ invoices.length }} selected
                <span class="ms-2 font-medium text-foreground tabular-nums">
                    {{ currency.format(selectedAmount()) }}
                </span>
            </p>
            <button
                type="button"
                uiButton
                variant="ghost"
                size="sm"
                [disabled]="selected().length === 0"
                (click)="selectAll(false)"
            >
                Clear selection
            </button>
        </div>
    </section>
    <section class="min-w-0 space-y-4">
        <h3 class="text-xl font-semibold tracking-tight">Right to left</h3>
        <iex-table-preview lang="ar" [arabic]="true" />
    </section>
    <section class="min-w-0 space-y-4">
        <h3 class="text-xl font-semibold tracking-tight">Wrapping long text</h3>
        <table uiTable class="table-fixed">
            <caption uiTableCaption>Long filenames wrap within the available space.</caption>
            <tbody uiTableBody>
                <tr uiTableRow>
                    <th uiTableHead scope="row" class="w-20">File</th>
                    <td uiTableCell class="wrap-anywhere whitespace-normal">
                        october-invoices-archive-2026-0000123456789-final-revision-03.csv
                    </td>
                </tr>
            </tbody>
        </table>
    </section>
</div>
```
