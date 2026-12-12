import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiLoadMoreComponent } from '@ui/components/load-more';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Load More examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-load-more-detailed-examples',
    imports: [ExampleCardComponent, UiLoadMoreComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Load More"
            description="Click Show more to count requests. The loading button ignores extra clicks."
            packageName="@ui/components/load-more"
        >
            <div class="example-stack">
                <ui-load-more
                    visible
                    label="Show more"
                    loadingLabel="Loading"
                    (loadMore)="onExampleLoadMore()"
                />

                <ui-load-more visible loading label="Show more" loadingLabel="Loading" />

                <div class="text-center text-sm text-muted-foreground">
                    Clicks emitted: {{ loadMoreClickCount() }}
                </div>
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadMoreDetailedExamplesComponent {
    protected readonly loadMoreClickCount = signal(0);

    /**
     * Increments the counter only on an accepted load event. The second control demonstrates
     * that a busy instance emits no event.
     */
    protected onExampleLoadMore(): void {
        this.loadMoreClickCount.update((value) => value + 1);
    }
}
