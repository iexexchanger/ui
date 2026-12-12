import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiCascadeSelectComponent, type UiCascadeSelectItem } from '@ui/components/cascade-select';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Cascade Select examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-cascade-select-detailed-examples',
    imports: [ExampleCardComponent, UiCascadeSelectComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Cascade Select"
            description="Choose Cards or Crypto, then pick a payout method from that category."
            packageName="@ui/components/cascade-select"
        >
            <ui-cascade-select
                placeholder="Choose payout method"
                [items]="cascadeItems"
                [(value)]="cascadeValue"
            />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CascadeSelectDetailedExamplesComponent {
    protected readonly cascadeValue = signal<string | number | null>('visa');

    protected readonly cascadeItems: readonly UiCascadeSelectItem[] = [
        {
            label: 'Cards',
            value: 'cards',
            children: [
                {
                    label: 'Visa / Mastercard',
                    value: 'visa',
                    code: 'CARD',
                },
                {
                    label: 'UnionPay',
                    value: 'unionpay',
                    code: 'UP',
                },
            ],
        },
        {
            label: 'Crypto',
            value: 'crypto',
            children: [
                {
                    label: 'USDT TRC20',
                    value: 'usdt-trc20',
                    code: 'TRC20',
                },
                {
                    label: 'Bitcoin',
                    value: 'btc',
                    code: 'BTC',
                },
            ],
        },
    ];
}
