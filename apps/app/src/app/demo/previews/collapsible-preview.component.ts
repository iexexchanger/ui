import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiCollapsibleComponent,
    UiCollapsibleContentComponent,
    UiCollapsibleTriggerDirective,
} from '@ui/components/collapsible';

/**
 * Order labels for the default and localized examples. The shipping address and order number
 * stay the same across languages.
 */
export interface CollapsibleOrderLabels {
    readonly order: string;
    readonly toggle: string;
    readonly status: string;
    readonly shipped: string;
    readonly address: string;
    readonly items: string;
    readonly headphones: string;
}

/**
 * English labels serve as the interactive example's defaults and as an option in the RTL card's
 * language switcher.
 */
export const englishOrderLabels: CollapsibleOrderLabels = {
    order: 'Order',
    toggle: 'Toggle details',
    status: 'Status',
    shipped: 'Shipped',
    address: 'Shipping address',
    items: 'Items',
    headphones: '2x Studio Headphones',
};

/**
 * Shows a controlled order summary in the main preview and RTL section. The status stays
 * visible. Direction comes from the container, and a local signal preserves expansion across
 * language and width changes.
 */
@Component({
    selector: 'iex-collapsible-preview',
    imports: [
        UiButtonComponent,
        UiCollapsibleComponent,
        UiCollapsibleContentComponent,
        UiCollapsibleTriggerDirective,
    ],
    host: { class: 'mx-auto block w-[350px] min-w-0 max-w-full' },
    templateUrl: './collapsible-preview.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollapsiblePreviewComponent {
    readonly labels = input(englishOrderLabels);
    protected readonly orderOpen = signal(false);
}
