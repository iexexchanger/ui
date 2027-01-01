import { ChangeDetectionStrategy, Component, signal, afterNextRender } from '@angular/core';
import { injectUiResource, provideUiLocale } from '@ui/core/behavior';
import { UiLoadMoreComponent, UiResourceViewComponent } from '@ui/components/load-more';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Load More examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-load-more-detailed-examples',
    imports: [ExampleCardComponent, UiLoadMoreComponent, UiResourceViewComponent],
    providers: [provideUiLocale({ locale: 'en' })],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Load More"
            description="Click “Load more” to count requests. The loading button ignores extra clicks."
            packageName="@ui/components/load-more"
        >
            <div class="example-stack">
                <ui-load-more
                    visible
                    label="Load more"
                    loadingLabel="Loading"
                    (loadMore)="onExampleLoadMore()"
                />

                <ui-load-more visible loading label="Load more" loadingLabel="Loading" />

                <div class="text-center text-sm text-muted-foreground">
                    Clicks emitted: {{ loadMoreClickCount() }}
                </div>
            </div>
        </iex-example-card>
        <iex-example-card
            title="Recover a failed page"
            description="The second page fails once. Retry to append results without losing the first page."
            packageName="@ui/components/load-more"
        >
            <section aria-label="Resource pages" class="grid min-h-32 w-full max-w-sm gap-3">
                <ui-resource-view [resource]="cities">
                    <ul class="mb-3 divide-y">
                        @for (city of cities.items(); track city) {
                            <li class="py-2">{{ city }}</li>
                        }
                    </ul>
                </ui-resource-view>
            </section>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadMoreDetailedExamplesComponent {
    protected readonly loadMoreClickCount = signal(0);
    private failOnce = true;
    protected readonly cities = injectUiResource<string>({
        key: 'cities',
        loader: async ({ cursor }) => {
            if (cursor === null) return { items: ['Helsinki', 'Oslo'], next: 'next' };
            if (this.failOnce) {
                this.failOnce = false;
                throw new Error('Simulated page failure.');
            }
            return { items: ['Stockholm'] };
        },
    });
    /**
     * Start the example only after hydration so the first server and client views match.
     */
    constructor() {
        afterNextRender(() => void this.cities.search(''));
    }

    /**
     * Increments the counter only on an accepted load event. The second control demonstrates
     * that a busy instance emits no event.
     */
    protected onExampleLoadMore(): void {
        this.loadMoreClickCount.update((value) => value + 1);
    }
}
