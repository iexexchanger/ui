import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { UiBadgeComponent } from '@ui/components/badge';
import {
    UiDataTableComponent,
    type UiDataTableColumn,
    type UiDataTableKey,
    type UiDataTableQuery,
} from '@ui/components/data-table';

/**
 * A document row whose key survives sorting and filtering.
 */
export interface DocumentEntry {
    readonly id: string;
    readonly name: string;
    readonly pages: number;
}

/**
 * Sortable documents with controlled selection and a selection count. Adapt the columns and query
 * to your data.
 */
@Component({
    selector: 'iex-documents-table',
    imports: [UiBadgeComponent, UiDataTableComponent],
    template: `
        <div class="grid min-w-0 gap-3">
            <h2 class="flex items-center gap-2 text-lg font-medium">
                {{ heading() }}
                <ui-badge variant="secondary">
                    {{ selected().length }} / {{ rows().length }}
                </ui-badge>
            </h2>
            <ui-data-table
                [aria-label]="heading()"
                [rows]="rows()"
                [rowKey]="rowKey"
                [columns]="columns"
                [(query)]="query"
                selectionMode="multiple"
                [(selectedKeys)]="selected"
            />
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentsTableComponent {
    readonly heading = input<string>($localize`:@@iex.block.documents:Документы`);
    readonly rows = input.required<readonly DocumentEntry[]>();
    readonly query = model<UiDataTableQuery>({ pageSize: 10 });
    readonly selected = model<readonly UiDataTableKey[]>([]);
    protected readonly columns: readonly UiDataTableColumn<DocumentEntry>[] = [
        { id: 'name', header: $localize`:@@iex.block.name:Название`, value: (row) => row.name },
        {
            id: 'pages',
            header: $localize`:@@iex.block.pages:Страниц`,
            value: (row) => row.pages,
            align: 'numeric',
        },
    ];

    /**
     * Returns the stable key used for selection and DOM tracking.
     */
    protected readonly rowKey = (row: DocumentEntry): string => row.id;
}
