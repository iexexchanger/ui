import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    type TemplateRef,
    computed,
    input,
    signal,
    viewChild,
} from '@angular/core';
import {
    ChevronDown,
    CircleCheck,
    CircleDashed,
    CircleX,
    Clock,
    Columns3,
    Copy,
    Ellipsis,
    Receipt,
    Search,
    User,
    X,
} from '@lucide/icons';
import type { UiIcon } from '@ui/utils';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDataTableComponent,
    type UiDataTableCellContext,
    type UiDataTableColumn,
    type UiDataTableHeaderContext,
    type UiDataTableLabels,
    type UiDataTableQuery,
} from '@ui/components/data-table';
import {
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogFooterComponent,
    UiDialogHeaderComponent,
    UiDialogTitleComponent,
} from '@ui/components/dialog';
import {
    UiDropdownMenuCheckboxItemComponent,
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuLabelComponent,
    UiDropdownMenuSeparatorComponent,
    UiDropdownMenuTriggerDirective,
} from '@ui/components/dropdown-menu';
import {
    UiInputGroupAddonComponent,
    UiInputGroupButtonDirective,
    UiInputGroupComponent,
    UiInputGroupInputDirective,
} from '@ui/components/input-group';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';

/**
 * Local sample records. IDs survive reordering, and amounts sort numerically before formatting.
 */
interface Payment {
    readonly id: string;
    readonly customer: string;
    readonly email: string;
    readonly status: 'success' | 'processing' | 'pending' | 'failed';
    readonly amount: number;
}

/**
 * Content for the table's shared dialog. Selecting a menu command updates the row and detail
 * type together.
 */
interface Detail {
    readonly row: Payment;
    readonly kind: 'customer' | 'payment';
}

/**
 * Connects external filters and menus to one table instance. Both locales use the same local
 * data and keep separate selections. Search targets the first data column. Its address fits
 * between the pinned checkbox and menu even in a narrow preview.
 */
@Component({
    selector: 'iex-data-table-preview',
    imports: [
        NgTemplateOutlet,
        UiBadgeComponent,
        UiButtonComponent,
        UiControlGlyphComponent,
        UiDataTableComponent,
        UiDialogCloseDirective,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogDescriptionComponent,
        UiDialogFooterComponent,
        UiDialogHeaderComponent,
        UiDialogTitleComponent,
        UiDropdownMenuCheckboxItemComponent,
        UiDropdownMenuComponent,
        UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuLabelComponent,
        UiDropdownMenuSeparatorComponent,
        UiDropdownMenuTriggerDirective,
        UiInputGroupAddonComponent,
        UiInputGroupButtonDirective,
        UiInputGroupComponent,
        UiInputGroupInputDirective,
    ],
    templateUrl: './data-table-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    styles: `
        :host {
            container: payments / inline-size;
        }

        .filters {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 0.75rem;
            min-width: 0;
        }

        .search {
            --ui-input-group-height: 2.25rem;
            --ui-input-group-input-height: 2.125rem;
            flex: 1;
            max-inline-size: 22rem;
        }

        .search input::-webkit-search-cancel-button {
            display: none;
        }

        .column-picker {
            height: 2.25rem;
            gap: 0.625rem;
        }

        .email {
            display: block;
            /* Reserve 48 px for selection, 56 px for the menu, and 26 px for borders and
               horizontal padding. Size the rest relative to the preview. */
            max-inline-size: calc(100cqi - 130px);
            overflow-wrap: anywhere;
        }

        @container payments (width < 18rem) {
            .email {
                font-size: 0.78125rem;
                letter-spacing: -0.015em;
            }
        }

        @container payments (width < 23rem) {
            .filters {
                gap: 0.5rem;
            }

            .column-picker {
                width: 2.25rem;
                padding-inline: 0;
            }

            .column-picker :is(span, .chevron) {
                display: none;
            }
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTablePreviewComponent {
    readonly arabic = input(false);
    private readonly dialog = viewChild.required(UiDialogComponent);
    private readonly statusCell =
        viewChild.required<TemplateRef<UiDataTableCellContext<Payment>>>('status');
    private readonly moneyCell =
        viewChild.required<TemplateRef<UiDataTableCellContext<Payment>>>('money');
    private readonly emailCell =
        viewChild.required<TemplateRef<UiDataTableCellContext<Payment>>>('address');
    private readonly actionCell =
        viewChild.required<TemplateRef<UiDataTableCellContext<Payment>>>('actions');
    private readonly actionHeader =
        viewChild.required<TemplateRef<UiDataTableHeaderContext<Payment>>>('actionsHeader');
    protected readonly icons = {
        search: Search,
        clear: X,
        columns: Columns3,
        down: ChevronDown,
        actions: Ellipsis,
        copy: Copy,
        customer: User,
        payment: Receipt,
    };
    private readonly statusIcons = {
        success: CircleCheck,
        processing: CircleDashed,
        pending: Clock,
        failed: CircleX,
    };
    protected readonly detail = signal<Detail | null>(null);
    protected readonly feedback = signal('');
    protected readonly query = signal<UiDataTableQuery>({ pageSize: 5 });
    protected readonly payments: readonly Payment[] = [
        {
            id: 'PM-001',
            customer: 'Jules Martin',
            email: 'jules@example.com',
            status: 'success',
            amount: 146.5,
        },
        {
            id: 'PM-002',
            customer: 'Ada Liu',
            email: 'ada@example.com',
            status: 'success',
            amount: 84,
        },
        {
            id: 'PM-003',
            customer: 'Mira Shah',
            email: 'mira@studio.test',
            status: 'processing',
            amount: 320,
        },
        {
            id: 'PM-004',
            customer: 'Sven Berg',
            email: 'sven@studio.test',
            status: 'pending',
            amount: 129.9,
        },
        {
            id: 'PM-005',
            customer: 'Nina Ford',
            email: 'nina@example.com',
            status: 'failed',
            amount: 72,
        },
        {
            id: 'PM-006',
            customer: 'Alex Diaz',
            email: 'alex@studio.test',
            status: 'success',
            amount: 380,
        },
        {
            id: 'PM-007',
            customer: 'Marcel Yang',
            email: 'marcel@example.com',
            status: 'pending',
            amount: 67.95,
        },
        {
            id: 'PM-008',
            customer: 'Ravi Costa',
            email: 'ravi@example.com',
            status: 'success',
            amount: 928,
        },
        {
            id: 'PM-009',
            customer: 'Zoe Bell',
            email: 'zoe@studio.test',
            status: 'failed',
            amount: 214,
        },
        {
            id: 'PM-010',
            customer: 'Elena Park',
            email: 'elena@example.com',
            status: 'processing',
            amount: 68,
        },
        {
            id: 'PM-011',
            customer: 'David Cruz',
            email: 'david@example.com',
            status: 'success',
            amount: 523.2,
        },
        {
            id: 'PM-012',
            customer: 'Tara West',
            email: 'tara@example.com',
            status: 'pending',
            amount: 115,
        },
    ];

    protected readonly currency = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    });

    /**
     * Match checkbox names, action labels, and selection feedback to the language of this
     * table's headings.
     */
    protected readonly labels = computed<Partial<UiDataTableLabels>>(() => {
        if (this.arabic()) {
            return {
                selectRow: 'تحديد الصف',
                selectPage: 'تحديد الكل',
                previous: 'السابق',
                next: 'التالي',
                selectionSummary: (count, total) => 'تم تحديد ' + count + ' من ' + total + ' صفوف',
            };
        }
        return {
            selectRow: 'Select row',
            selectPage: 'Select all',
            previous: 'Previous',
            next: 'Next',
            selectionSummary: (count, total) => count + ' of ' + total + ' row(s) selected.',
        };
    });

    protected readonly text = computed(() =>
        this.arabic()
            ? {
                  title: 'المدفوعات',
                  filter: 'تصفية البريد الإلكتروني',
                  clear: 'مسح تصفية البريد الإلكتروني',
                  empty: 'لا توجد نتائج.',
                  columns: 'الأعمدة',
                  status: 'الحالة',
                  email: 'البريد الإلكتروني',
                  amount: 'المبلغ',
                  actions: 'الإجراءات',
                  open: 'فتح قائمة',
                  copy: 'نسخ معرّف الدفعة',
                  copied: 'تم نسخ',
                  manual: 'انسخ يدويًا',
                  viewCustomer: 'عرض العميل',
                  customer: 'العميل',
                  viewPayment: 'عرض تفاصيل الدفعة',
                  payment: 'تفاصيل الدفعة',
                  done: 'تم',
                  success: 'ناجحة',
                  processing: 'قيد المعالجة',
                  pending: 'معلّقة',
                  failed: 'فاشلة',
              }
            : {
                  title: 'Payments',
                  filter: 'Filter emails',
                  clear: 'Clear email filter',
                  empty: 'No results.',
                  columns: 'Columns',
                  status: 'Status',
                  email: 'Email',
                  amount: 'Amount',
                  actions: 'Actions',
                  open: 'Open menu for',
                  copy: 'Copy payment ID',
                  copied: 'Copied',
                  manual: 'Copy manually',
                  viewCustomer: 'View customer',
                  customer: 'Customer',
                  viewPayment: 'View payment details',
                  payment: 'Payment details',
                  done: 'Done',
                  success: 'Success',
                  processing: 'Processing',
                  pending: 'Pending',
                  failed: 'Failed',
              },
    );

    /**
     * Showing the address first keeps mobile searches in context. The amount fills the
     * remaining space, and the menu stays at the logical end of the row.
     */
    protected readonly columns = computed<readonly UiDataTableColumn<Payment>[]>(() => {
        const labels = this.text();
        return [
            {
                id: 'email',
                header: labels.email,
                value: (row) => row.email,
                cell: this.emailCell(),
                width: 215,
            },
            {
                id: 'status',
                header: labels.status,
                value: (row) => labels[row.status],
                cell: this.statusCell(),
                width: 132,
                sortable: false,
            },
            {
                id: 'amount',
                header: labels.amount,
                value: (row) => row.amount,
                cell: this.moneyCell(),
                align: 'numeric',
                width: 114,
            },
            {
                id: 'actions',
                header: labels.actions,
                headerCell: this.actionHeader(),
                value: (row) => row.id,
                cell: this.actionCell(),
                width: 56,
                minWidth: 56,
                align: 'center',
                pin: 'end',
                filterable: false,
                sortable: false,
                hideable: false,
            },
        ];
    });

    /**
     * Maps a status code to the same icon in the cell and the dialog.
     * @param row Original record, independent of display language.
     * @returns Icon path that accompanies the status label.
     */
    protected statusIcon(row: Payment): UiIcon {
        return this.statusIcons[row.status];
    }

    /**
     * Tracks selection by the original record across pagination and sorting.
     * @param row Visible row.
     * @returns Stable key for the sample record.
     */
    protected readonly rowKey = (row: Payment): string => row.id;

    /**
     * Copies only the requested ID. If the browser denies clipboard access, display selectable
     * text for manual copying.
     * @param id ID from the selected row's menu.
     */
    protected async copyId(id: string): Promise<void> {
        try {
            await navigator.clipboard.writeText(id);
            this.feedback.set(this.text().copied + ' ' + id);
        } catch {
            this.feedback.set(this.text().manual + ' ' + id);
        }
    }

    /**
     * Opens the shared dialog for the selected row. Focus returns to the persistent trigger
     * even after the menu closes and unmounts.
     * @param menu Menu containing the selected command.
     * @param row Selected record on the current page.
     * @param kind Customer or record details to display.
     */
    protected showDetails(menu: UiDropdownMenuComponent, row: Payment, kind: Detail['kind']): void {
        const trigger = menu.getTriggerElement();
        const dialog = this.dialog();
        if (trigger) dialog.registerTrigger(trigger);
        this.detail.set({ row, kind });
        dialog.openDialog();
    }
}
