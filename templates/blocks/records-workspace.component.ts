import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    model,
    output,
    viewChild,
    type TemplateRef,
} from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDataTableComponent,
    type UiDataTableCellContext,
    type UiDataTableColumn,
    type UiDataTableQuery,
} from '@ui/components/data-table';
import {
    UiDrawerCloseDirective,
    UiDrawerComponent,
    UiDrawerContentComponent,
    UiDrawerDescriptionComponent,
    UiDrawerFooterComponent,
    UiDrawerHeaderComponent,
    UiDrawerScrollableComponent,
    UiDrawerTitleComponent,
    UiDrawerTriggerDirective,
} from '@ui/components/drawer';

/**
 * A searchable row with a stable key and additional text reserved for the details drawer.
 * Keep status labels in the language of the application.
 */
export interface WorkspaceRecord {
    readonly id: string;
    readonly title: string;
    readonly status: string;
    readonly details: string;
}

/**
 * Browse records in a table or compact cards. The title opens a drawer in the row's own
 * context, so closing it restores the trigger without reconstructing the current query.
 */
@Component({
    selector: 'iex-records-workspace',
    imports: [
        UiButtonComponent,
        UiDataTableComponent,
        UiDrawerComponent,
        UiDrawerContentComponent,
        UiDrawerTriggerDirective,
        UiDrawerHeaderComponent,
        UiDrawerTitleComponent,
        UiDrawerDescriptionComponent,
        UiDrawerScrollableComponent,
        UiDrawerFooterComponent,
        UiDrawerCloseDirective,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section class="grid min-w-0 gap-3">
            <h2 class="text-lg font-medium" i18n>Records</h2>
            @if (problem() && !loading()) {
                <div role="alert" class="flex flex-wrap items-center gap-2">
                    <span class="min-w-0 wrap-anywhere">{{ problem() }}</span>
                    <button type="button" uiButton variant="outline" (click)="retry.emit()" i18n>
                        Retry
                    </button>
                </div>
            } @else {
                <ui-data-table
                    aria-label="Records"
                    i18n-aria-label
                    [rows]="rows()"
                    [columns]="columns()"
                    [rowKey]="recordKey"
                    [(query)]="query"
                    [total]="total()"
                    [loading]="loading()"
                    searchable
                    columnFilters
                    emptyText="No matching records."
                    i18n-emptyText
                />
            }
        </section>
        <ng-template #titleCell let-record>
            <ui-drawer>
                <button
                    uiButton
                    uiDrawerTrigger
                    type="button"
                    variant="link"
                    class="max-w-full px-0"
                    [disabled]="loading()"
                >
                    <span class="truncate">{{ record.title }}</span>
                </button>
                <ui-drawer-content>
                    <ui-drawer-header>
                        <ui-drawer-title>{{ record.title }}</ui-drawer-title>
                        <ui-drawer-description>{{ record.status }}</ui-drawer-description>
                    </ui-drawer-header>
                    <ui-drawer-scrollable class="p-4">
                        <p class="whitespace-pre-wrap wrap-anywhere">{{ record.details }}</p>
                    </ui-drawer-scrollable>
                    <ui-drawer-footer>
                        <button type="button" uiButton uiDrawerClose i18n>Close</button>
                    </ui-drawer-footer>
                </ui-drawer-content>
            </ui-drawer>
        </ng-template>
    `,
})
export class RecordsWorkspaceComponent {
    /**
     * Pass all rows for client filtering or the current page when supplying a total.
     */
    readonly rows = input.required<readonly WorkspaceRecord[]>();
    /**
     * A server count, including zero, delegates query processing to the application.
     * The default null keeps sorting and filtering local.
     */
    readonly total = input<number | null>(null);
    /**
     * Search, filters, sorting and pagination emitted together on each table action.
     * The initial page contains up to ten records.
     */
    readonly query = model<UiDataTableQuery>({ pageSize: 10 });
    /**
     * Disable stale row actions and show the table loading state while fetching.
     */
    readonly loading = input(false);
    /**
     * Optional failure message, hidden while retrying a request.
     */
    readonly problem = input<string | null>(null);
    /**
     * Request the same query again after an error. The application owns cancellation.
     */
    readonly retry = output<void>();

    private readonly titleCell =
        viewChild.required<TemplateRef<UiDataTableCellContext<WorkspaceRecord>>>('titleCell');

    /**
     * Preserve row identity across filtering, sorting and replacement of server data.
     */
    protected readonly recordKey = (record: WorkspaceRecord): string => record.id;

    protected readonly columns = computed<readonly UiDataTableColumn<WorkspaceRecord>[]>(() => [
        {
            id: 'title',
            header: $localize`Title`,
            value: (record: WorkspaceRecord): string => record.title,
            cell: this.titleCell(),
            mobileRole: 'title',
        },
        {
            id: 'status',
            header: $localize`Status`,
            value: (record: WorkspaceRecord): string => record.status,
            mobileRole: 'badge',
        },
    ]);
}
