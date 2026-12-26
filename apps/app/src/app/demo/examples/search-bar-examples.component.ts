import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiSearchBarComponent } from '@ui/components/search-bar';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Submit a query and optionally keep recent searches in memory.
 */
@Component({
    selector: 'iex-search-bar-detailed-examples',
    imports: [ExampleCardComponent, UiSearchBarComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Search Bar"
            packageName="@ui/components/search-bar"
            description="Submit a query and optionally keep recent searches in memory."
        >
            <div class="grid w-full min-w-0 grid-cols-1 gap-3">
                <ui-search-bar
                    [historyLimit]="3"
                    [suggestions]="places"
                    (submitted)="result.set($event)"
                />
                @if (result()) {
                    <output class="wrap-anywhere">Submitted {{ result() }}</output>
                }
            </div>
        </iex-example-card>
    `,
})
export class SearchBarDetailedExamplesComponent {
    protected readonly places = ['Oslo', 'Toronto', 'Sydney'];
    protected readonly result = signal('');
}
