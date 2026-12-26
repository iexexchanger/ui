import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiPullToRefreshComponent } from '@ui/components/pull-to-refresh';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Request a refresh at the top of a scroll region or use the refresh button.
 */
@Component({
    selector: 'iex-pull-to-refresh-detailed-examples',
    imports: [ExampleCardComponent, UiPullToRefreshComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Pull to Refresh"
            packageName="@ui/components/pull-to-refresh"
            description="Request a refresh at the top of a scroll region or use the refresh button."
        >
            <div class="grid w-full min-w-0 grid-cols-1 gap-3">
                <ui-pull-to-refresh (refresh)="refresh()">
                    <div class="p-3">
                        Refresh count
                        <output>{{ count() }}</output>
                    </div>
                </ui-pull-to-refresh>
            </div>
        </iex-example-card>
    `,
})
export class PulltoRefreshDetailedExamplesComponent {
    protected readonly count = signal(0);
    /**
     * Count deliberate refresh requests without contacting a server.
     */
    protected refresh(): void {
        this.count.update((previous) => previous + 1);
    }
}
