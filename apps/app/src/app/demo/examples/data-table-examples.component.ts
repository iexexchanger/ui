import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    type TemplateRef,
    computed,
    signal,
    viewChild,
} from '@angular/core';
import {
    ArrowDown,
    ArrowUp,
    EyeOff,
    FileText,
    Funnel,
    MoveVertical,
    Undo2,
    X,
} from '@lucide/icons';
import type { UiIcon } from '@ui/utils';
import { UiAvatarComponent, UiAvatarFallbackComponent } from '@ui/components/avatar';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import {
    UiDataTableComponent,
    type UiDataTableCellContext,
    type UiDataTableColumn,
    type UiDataTableHeaderContext,
    type UiDataTableKey,
    type UiDataTableLabels,
    type UiDataTableQuery,
} from '@ui/components/data-table';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuSeparatorComponent,
    UiDropdownMenuTriggerDirective,
} from '@ui/components/dropdown-menu';
import { UiLabelDirective } from '@ui/components/label';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';
import { ExampleCardComponent } from '../../example-card.component';
import { DataTablePreviewComponent } from '../previews/data-table-preview.component';

/**
 * Each local record keeps a stable key across sorting, filtering, and pagination. The page
 * count stays numeric.
 */
interface DocumentRow {
    readonly id: number;
    readonly title: string;
    readonly owner: string;
    readonly pages: number;
}

/**
 * Connects column menus and settings to one document table. Two-way binding preserves search,
 * ordering, and selection across pagination and virtual scrolling. Collapsing the filters
 * changes only the header layout. The Arabic example below has independent state.
 */
@Component({
    selector: 'iex-data-table-detailed-examples',
    imports: [
        ExampleCardComponent,
        DataTablePreviewComponent,
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiBadgeComponent,
        UiButtonComponent,
        UiCheckboxComponent,
        UiControlGlyphComponent,
        UiLabelDirective,
        UiDataTableComponent,
        UiDropdownMenuComponent,
        UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuSeparatorComponent,
        UiDropdownMenuTriggerDirective,
    ],
    host: { class: 'contents' },
    styles: `
        .documents {
            container: documents / inline-size;
            display: grid;
            gap: 1rem;
            min-width: 0;
        }

        .document-tools,
        .document-tools header,
        .document-tools nav {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.625rem;
        }

        .document-tools {
            justify-content: space-between;
            row-gap: 0.875rem;
        }

        .document-tools nav {
            gap: 0.5rem;
        }

        .document-tools label {
            min-height: 2.25rem;
            margin-inline-end: 0.625rem;
            padding-inline-start: 0.25rem;
        }

        .document-tools button {
            height: 2.25rem;
            box-shadow: none;
        }

        .document-tools button[aria-pressed='true'] {
            background: var(--muted);
        }

        .document-heading {
            max-width: 100%;
            padding-inline: 0.5rem;
            margin-inline-start: -0.5rem;
            gap: 0.5rem;
        }

        .document-heading.numeric {
            flex-direction: row-reverse;
            margin-inline-start: 0;
            margin-inline-end: -0.5rem;
        }

        @container documents (width < 30rem) {
            .document-tools nav {
                width: 100%;
            }

            .document-tools label {
                margin-inline-end: auto;
            }

            .document-tools button {
                width: 2.25rem;
                padding-inline: 0;
            }

            .document-tools button span {
                display: none;
            }
        }
    `,
    template: `
        <iex-example-card
            id="data-table-examples"
            class="example-card-host--wide"
            title="Data Table"
            description="Sort, filter and select rows. Resize, pin or hide columns and switch between pages and virtual scrolling."
            packageName="@ui/components/data-table"
        >
            <div class="grid min-w-0 gap-8">
                <section class="documents">
                    <div class="document-tools">
                        <header>
                            <h3 class="text-base font-semibold tracking-tight">5,000 documents</h3>
                            <span
                                uiBadge
                                variant="secondary"
                                class="h-6 tabular-nums"
                                role="status"
                            >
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
                    <ng-template
                        #heading
                        let-column
                        let-direction="direction"
                        let-canHide="canHide"
                    >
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
                                <ui-dropdown-menu-item
                                    (selected)="documentsTable.setSort(column.id, 'asc')"
                                >
                                    <svg [uiControlGlyph]="icons.up" class="size-3.5" />
                                    Ascending
                                </ui-dropdown-menu-item>
                                <ui-dropdown-menu-item
                                    (selected)="documentsTable.setSort(column.id, 'desc')"
                                >
                                    <svg [uiControlGlyph]="icons.down" class="size-3.5" />
                                    Descending
                                </ui-dropdown-menu-item>
                                @if (direction) {
                                    <ui-dropdown-menu-item
                                        (selected)="documentsTable.setSort(column.id, null)"
                                    >
                                        <svg [uiControlGlyph]="icons.clear" class="size-3.5" />
                                        Clear sorting
                                    </ui-dropdown-menu-item>
                                }
                                @if (canHide) {
                                    <ui-dropdown-menu-separator />
                                    <ui-dropdown-menu-item
                                        (selected)="hideColumn(documentsTable, column.id)"
                                    >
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
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTableDetailedExamplesComponent {
    private readonly filters = viewChild.required<unknown, ElementRef<HTMLButtonElement>>(
        'filters',
        {
            read: ElementRef,
        },
    );
    private readonly reset = viewChild.required<unknown, ElementRef<HTMLButtonElement>>('reset', {
        read: ElementRef,
    });
    private readonly titleCell =
        viewChild.required<TemplateRef<UiDataTableCellContext<DocumentRow>>>('title');
    private readonly authorCell =
        viewChild.required<TemplateRef<UiDataTableCellContext<DocumentRow>>>('author');
    private readonly heading =
        viewChild.required<TemplateRef<UiDataTableHeaderContext<DocumentRow>>>('heading');
    private pageSize = 5;
    protected readonly filtersOpen = signal(true);
    protected readonly icons = {
        filter: Funnel,
        reset: Undo2,
        file: FileText,
        hide: EyeOff,
        up: ArrowUp,
        down: ArrowDown,
        sort: MoveVertical,
        clear: X,
    };
    protected readonly selected = signal<readonly UiDataTableKey[]>([]);
    protected readonly query = signal<UiDataTableQuery>({ pageSize: this.pageSize });
    protected readonly virtual = computed(() => this.query().pageSize === 0);
    protected readonly documents = Array.from({ length: 5000 }, (_, index): DocumentRow => ({
        id: index + 1,
        title: 'Document ' + (index + 1),
        owner: ['Alex', 'Jamie', 'Morgan', 'Robin'][index % 4],
        pages: (((index + 4) * 7) % 97) + 1,
    }));
    protected readonly columns = computed<readonly UiDataTableColumn<DocumentRow>[]>(() => [
        {
            id: 'title',
            header: 'Title',
            value: (row) => row.title,
            width: 208,
            minWidth: 120,
            cell: this.titleCell(),
            headerCell: this.heading(),
        },
        {
            id: 'owner',
            header: 'Author',
            value: (row) => row.owner,
            width: 174,
            minWidth: 116,
            cell: this.authorCell(),
            headerCell: this.heading(),
        },
        {
            id: 'pages',
            header: 'Pages',
            value: (row) => row.pages,
            width: 124,
            minWidth: 105,
            align: 'numeric',
            headerCell: this.heading(),
        },
    ]);
    /**
     * Active filters remain visible in the collapsed header, even for temporarily hidden
     * columns.
     */
    protected readonly activeFilters = computed(() => {
        const values = this.query().filters;
        return this.columns()
            .filter((column) => values?.[column.id]?.trim())
            .map((column) => column.header)
            .join(', ');
    });

    protected readonly labels: UiDataTableLabels = {
        search: 'Search documents',
        filter: 'Filter',
        columns: 'Columns',
        width: 'Width',
        before: 'Move earlier',
        after: 'Move later',
        pin: 'Pin',
        start: 'Start',
        end: 'End',
        unpinned: 'Unpinned',
        selectRow: 'Select row',
        selectPage: 'Select page',
        first: 'First page',
        last: 'Last page',
        previous: 'Previous',
        next: 'Next',
        pageSize: 'Rows per page',
        loading: 'Loading documents',
        /**
         * Formats the selection count in the current results consistently with the document
         * count in the header, including after filtering.
         */
        selectionSummary: (count, total) =>
            count.toLocaleString('en-US') + ' of ' + total.toLocaleString('en-US') + ' selected',
    };

    /**
     * Clears only column filters and moves focus to the persistent filter button. Preserves the
     * global search and sort direction.
     */
    protected clearFilters(): void {
        this.filters().nativeElement.focus();
        this.query.update((current) => ({ ...current, filters: {}, page: 1 }));
    }

    /**
     * Chooses a column menu icon from the existing sort state.
     * @param direction Current column's aria-sort value.
     * @returns Directional sort icon, or the neutral icon before sorting.
     */
    protected sortIcon(direction: UiDataTableHeaderContext<DocumentRow>['direction']): UiIcon {
        if (direction === 'ascending') return this.icons.up;
        if (direction === 'descending') return this.icons.down;
        return this.icons.sort;
    }

    /**
     * Moves focus to an available action after hiding the header that owns the menu.
     * @param table Table that controls column visibility and order.
     * @param id Field key selected in the menu.
     */
    protected hideColumn(table: UiDataTableComponent<DocumentRow>, id: string): void {
        table.setColumnVisible(id, false);
        this.reset().nativeElement.focus();
    }

    /**
     * Returns the original record ID regardless of display order.
     * @param row Document on the current page or in the virtual viewport.
     */
    protected readonly rowKey = (row: DocumentRow): number => row.id;

    /**
     * Saves the page size before switching to continuous scrolling. Returning to pagination
     * restores the size and keeps the current filters.
     * @param enabled Whether to use a virtual viewport without page numbers.
     */
    protected setVirtual(enabled: boolean): void {
        const current = this.query();
        if (enabled && current.pageSize) this.pageSize = current.pageSize;
        this.query.set({ ...current, page: 1, pageSize: enabled ? 0 : this.pageSize });
    }
}
