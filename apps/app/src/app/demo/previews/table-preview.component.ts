import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { CircleCheck, CircleDashed, Clock } from '@lucide/icons';
import {
    UiTableDirective,
    UiTableHeaderDirective,
    UiTableBodyDirective,
    UiTableFooterDirective,
    UiTableRowDirective,
    UiTableHeadDirective,
    UiTableCellDirective,
    UiTableCaptionDirective,
    UiTableContainerComponent,
} from '@ui/components/table';

/**
 * Shows the same invoices with localized labels and reading direction. Separate bdi elements
 * preserve the order of currency and invoice numbers within Arabic text. The payment method
 * moves below the invoice number on narrow screens. Text conveys status independently of color.
 */
@Component({
    selector: 'iex-table-preview',
    imports: [
        UiIconComponent,
        UiTableDirective,
        UiTableHeaderDirective,
        UiTableBodyDirective,
        UiTableFooterDirective,
        UiTableRowDirective,
        UiTableHeadDirective,
        UiTableCellDirective,
        UiTableCaptionDirective,
        UiTableContainerComponent,
    ],
    templateUrl: './table-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablePreviewComponent {
    readonly arabic = input(false);
    protected readonly statusIcons = {
        paid: CircleCheck,
        pending: Clock,
        unpaid: CircleDashed,
    };
    protected readonly invoices = [
        { id: 'INV-001', status: 'paid', method: 'card', amount: 250 },
        { id: 'INV-002', status: 'pending', method: 'wallet', amount: 150 },
        { id: 'INV-003', status: 'unpaid', method: 'transfer', amount: 350 },
        { id: 'INV-004', status: 'paid', method: 'card', amount: 450 },
        { id: 'INV-005', status: 'paid', method: 'wallet', amount: 550 },
        { id: 'INV-006', status: 'pending', method: 'transfer', amount: 200 },
        { id: 'INV-007', status: 'unpaid', method: 'card', amount: 300 },
    ] as const;
    protected readonly total = this.invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
    protected readonly dollars = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    });
    protected readonly labels = computed(() => {
        if (this.arabic()) {
            return {
                region: 'الفواتير الأخيرة',
                caption: 'قائمة بفواتيرك الأخيرة.',
                invoice: 'الفاتورة',
                status: 'الحالة',
                method: 'طريقة الدفع',
                amount: 'المبلغ',
                total: 'الإجمالي',
                paid: 'مدفوعة',
                pending: 'قيد الانتظار',
                unpaid: 'غير مدفوعة',
                card: 'بطاقة ائتمان',
                wallet: 'باي بال',
                transfer: 'تحويل بنكي',
            };
        }
        return {
            region: 'Recent invoices',
            caption: 'A list of your recent invoices.',
            invoice: 'Invoice',
            status: 'Status',
            method: 'Method',
            amount: 'Amount',
            total: 'Total',
            paid: 'Paid',
            pending: 'Pending',
            unpaid: 'Unpaid',
            card: 'Credit card',
            wallet: 'PayPal',
            transfer: 'Bank transfer',
        };
    });
}
