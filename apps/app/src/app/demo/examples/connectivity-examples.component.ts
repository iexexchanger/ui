import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiConnectivityBannerComponent } from '@ui/components/connectivity';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Show browser connectivity changes and offer a manual retry when offline.
 */
@Component({
    selector: 'iex-connectivity-detailed-examples',
    imports: [ExampleCardComponent, UiConnectivityBannerComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Connectivity"
            packageName="@ui/components/connectivity"
            description="Show browser connectivity changes and offer a manual retry when offline."
        >
            <div class="grid w-full min-w-0 grid-cols-1 gap-3">
                <ui-connectivity-banner [showOnline]="true" (retry)="requested.set(true)" />
                @if (requested()) {
                    <p>Retry requested</p>
                }
            </div>
        </iex-example-card>
    `,
})
export class ConnectivityDetailedExamplesComponent {
    protected readonly requested = signal(false);
}
