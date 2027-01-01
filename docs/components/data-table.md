# Data Table

Sort and filter records, then select rows to work with.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add data-table` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add data-table` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add data-table` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add data-table` | `bun install` |

Import from `@ui/components/data-table`.

## Anatomy

- `ui-data-table` → [`UiDataTableComponent`](../../packages/ui/components/data-table/data-table.component.ts)

## API

### UiDataTableComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| rows | input | import("@angular/core").InputSignal&lt;readonly T[]&gt; | Complete local dataset or a single page returned by the server. |
| columns | input | import("@angular/core").InputSignal&lt;readonly UiDataTableColumn&lt;T&gt;[]&gt; | Columns in initial order with their accessors and display functions. |
| rowKey | input | import("@angular/core").InputSignal&lt;(row: T) =&gt; UiDataTableKey&gt; | Stable, unique row key independent of array position. |
| summary | input | import("@angular/core").InputSignal&lt;TemplateRef&lt;UiDataTableSummaryContext&lt;T&gt;&gt; \| null&gt; | Optional compact record template. The native table remains available through the view switch. Fixed-pitch virtual lists keep their table layout at every width. |
| summaryBreakpoint | input | import("@angular/core").InputSignal&lt;number&gt; | Show the summary switch below this local viewport width in CSS pixels. Zero disables it. |
| compactView | input | import("@angular/core").InputSignal&lt;"auto" \| "cards" \| "table"&gt; | Keep the table, show cards or infer cards from column metadata. An explicit summary template has precedence over generated fields. |
| detailsLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Names the disclosure for lower-priority fields. |
| controlsLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Labels the compact sorting and filter controls. |
| summaryLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible and visible name for the pressed summary toggle. |
| aria-label | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for the native table and its scrolling region. |
| emptyText | input | import("@angular/core").InputSignal&lt;string&gt; | Message shown when the page is empty and no load is pending. A scoped empty string is valid. |
| labels | input | import("@angular/core").InputSignal&lt;Partial&lt;UiDataTableLabels&gt;&gt; | Overrides individual localized labels. |
| query | model | import("@angular/core").ModelSignal&lt;UiDataTableQuery&gt; | Current query. `queryChange` emits once per user action, including any page reset triggered by search, sorting, or a page size change. An omitted size uses the scoped size or 10. |
| pageSizeOptions | input | import("@angular/core").InputSignal&lt;readonly number[]&gt; | Available page sizes. Retains the current size even if omitted, discarding duplicates and values other than positive integers. |
| simplePagination | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows only adjacent page controls and the selection count. Both modes announce the current page to screen readers. |
| columnState | model | import("@angular/core").ModelSignal&lt;readonly UiDataTableColumnState[]&gt; | Column order, width, pinning, and visibility independent of row data. |
| selectedKeys | model | import("@angular/core").ModelSignal&lt;readonly UiDataTableKey[]&gt; | Selected keys across pages, including rows temporarily out of view. |
| selectionMode | input | import("@angular/core").InputSignal&lt;UiDataTableSelectionMode&gt; | Adds row selection checkboxes. The column takes no space when selection is off. |
| rowDisabled | input | import("@angular/core").InputSignal&lt;((row: T) =&gt; boolean) \| null&gt; | Excludes specific records from individual and bulk selection. |
| total | input | import("@angular/core").InputSignal&lt;number \| null&gt; | Server-filtered record count. Any number, including zero, disables client-side processing. Null enables local mode. |
| loading | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Indicates loading and blocks selection of stale rows. |
| searchable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows a global search field unless disabled by a scoped default or input. External query binding works without it. |
| columnFilters | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Adds text filters to searchable column headers. |
| configurable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enables menu controls for order, size, pinning, and visibility. |
| virtual | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Limits the DOM to a window of fixed-height rows. Long content truncates to one line. Custom templates must fit that height. |
| virtualPolicy | input | import("@angular/core").InputSignal&lt;"auto" \| "manual"&gt; | In auto mode, allow the performance profile to window pages with at least 100 plain rows. Compact cards and custom templates keep their natural height. Setting virtual to true always requests a fixed-height window, including for custom templates. |
| viewportHeight | input | import("@angular/core").InputSignal&lt;number&gt; | Maximum virtual viewport height in CSS pixels. |
| density | input | import("@angular/core").InputSignal&lt;UiTableDensity&gt; | Controls cell padding and virtual row height. Inherits the native table density setting. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes for the component root. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/data-table-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid min-w-0 gap-8">
    <section class="documents">
        <div class="document-tools">
            <header>
                <h3 class="text-base font-semibold tracking-tight">5,000 documents</h3>
                <span uiBadge variant="secondary" class="h-6 tabular-nums" role="status">
                    {{ selected().length }} selected
                </span>
            </header>
            <nav aria-label="Document view">
                <label uiLabel>
                    <ui-checkbox
                        aria-label="Virtual scrolling"
                        [checked]="virtual()"
                        (checkedChange)="setVirtual($event)"
                    />
                    Virtual scrolling
                </label>
                <button
                    #filters
                    type="button"
                    uiButton
                    variant="outline"
                    aria-label="Column filters"
                    title="Column filters"
                    [attr.aria-pressed]="filtersOpen()"
                    (click)="filtersOpen.set(!filtersOpen())"
                >
                    <svg [uiControlGlyph]="icons.filter" class="size-3.5" />
                    <span>Filters</span>
                </button>
                <button
                    #reset
                    uiButton
                    type="button"
                    variant="outline"
                    aria-label="Reset columns"
                    title="Reset columns"
                    (click)="documentsTable.columnState.set([])"
                >
                    <svg [uiControlGlyph]="icons.reset" class="size-3.5" />
                    <span>Reset columns</span>
                </button>
            </nav>
        </div>
        @if (!filtersOpen() && activeFilters()) {
            <button
                uiButton
                type="button"
                size="sm"
                variant="secondary"
                class="w-fit max-w-full"
                [attr.aria-label]="'Clear column filters · ' + activeFilters()"
                (click)="clearFilters()"
            >
                <span class="truncate">Filtered by {{ activeFilters() }}</span>
                <svg [uiControlGlyph]="icons.clear" class="size-3" />
            </button>
        }

        <ng-template #title let-value="value">
            <div class="flex min-w-0 items-center gap-2.5">
                <svg
                    [uiControlGlyph]="icons.file"
                    class="size-3.5 shrink-0 text-muted-foreground"
                />
                <span class="truncate font-medium">{{ value }}</span>
            </div>
        </ng-template>
        <ng-template #author let-value="value">
            <div class="flex min-w-0 items-center gap-2">
                <ui-avatar size="sm" class="size-6" aria-hidden="true">
                    <ui-avatar-fallback [text]="value" />
                </ui-avatar>
                <span class="truncate">{{ value }}</span>
            </div>
        </ng-template>
        <ng-template #heading let-column let-direction="direction" let-canHide="canHide">
            <ui-dropdown-menu>
                <button
                    uiButton
                    variant="ghost"
                    size="sm"
                    uiDropdownMenuTrigger
                    class="document-heading"
                    [class.numeric]="column.align === 'numeric'"
                >
                    <span class="truncate">{{ column.header }}</span>
                    <svg
                        [uiControlGlyph]="sortIcon(direction)"
                        class="size-3 text-muted-foreground"
                    />
                </button>
                <ui-dropdown-menu-content align="start" class="w-44">
                    <ui-dropdown-menu-item (selected)="documentsTable.setSort(column.id, 'asc')">
                        <svg [uiControlGlyph]="icons.up" class="size-3.5" />
                        Ascending
                    </ui-dropdown-menu-item>
                    <ui-dropdown-menu-item (selected)="documentsTable.setSort(column.id, 'desc')">
                        <svg [uiControlGlyph]="icons.down" class="size-3.5" />
                        Descending
                    </ui-dropdown-menu-item>
                    @if (direction) {
                        <ui-dropdown-menu-item (selected)="documentsTable.setSort(column.id, null)">
                            <svg [uiControlGlyph]="icons.clear" class="size-3.5" />
                            Clear sorting
                        </ui-dropdown-menu-item>
                    }
                    @if (canHide) {
                        <ui-dropdown-menu-separator />
                        <ui-dropdown-menu-item (selected)="hideColumn(documentsTable, column.id)">
                            <svg [uiControlGlyph]="icons.hide" class="size-3.5" />
                            Hide column
                        </ui-dropdown-menu-item>
                    }
                </ui-dropdown-menu-content>
            </ui-dropdown-menu>
        </ng-template>
        <ui-data-table
            #documentsTable="uiDataTable"
            aria-label="Documents"
            emptyText="No matching documents"
            [rows]="documents"
            [columns]="columns()"
            [pageSizeOptions]="[5, 10, 20, 30, 40, 50]"
            [rowKey]="rowKey"
            [labels]="labels"
            selectionMode="multiple"
            [virtual]="virtual()"
            [viewportHeight]="320"
            [(selectedKeys)]="selected"
            [(query)]="query"
            [columnFilters]="filtersOpen()"
        />
    </section>
    <section class="grid min-w-0 gap-3">
        <h3 class="text-base font-semibold tracking-tight">Right to left</h3>
        <iex-data-table-preview lang="ar" dir="rtl" [arabic]="true" />
    </section>
</div>
```
