import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { UiResource } from '../../core/behavior/resource';
import { injectUiText } from '../../utils/locale';
import { UiButtonComponent } from '../button/button.component';
import { UiLoadMoreComponent } from './load-more.component';

/**
 * Show loading, empty and failure states around a list, tree, table or detail view.
 * Successful rows remain mounted while refreshing or retrying the next page.
 * A page with no visible rows can still offer a cursor to continue the search.
 */
@Component({
    selector: 'ui-resource-view',
    imports: [UiButtonComponent, UiLoadMoreComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        'data-slot': 'resource-view',
        '[attr.aria-busy]': 'resource().loading()',
        '[attr.data-state]': 'resource().status()',
    },
    template: `
        @let source = resource();
        <div [hidden]="!source.items().length"><ng-content /></div>
        @if (source.loading()) {
            <div role="status">
                {{ text('ui.resource.loading', 'Loading…', 'Loading…', 'Загрузка…') }}
            </div>
        } @else if (source.status() === 'empty' && !source.hasMore()) {
            <div role="status">
                {{
                    emptyText() ??
                        text('ui.resource.empty', 'No results', 'No results', 'Нет результатов')
                }}
            </div>
        } @else if (source.status() === 'error') {
            @if (source.issue(); as issue) {
                <p role="alert">{{ issue.message }}</p>
            }
            <button type="button" uiButton variant="outline" (click)="source.retry()">
                {{ text('ui.resource.retry', 'Retry', 'Retry', 'Повторить') }}
            </button>
        } @else if (source.hasMore()) {
            <ui-load-more visible (loadMore)="source.more()" />
        }
    `,
})
export class UiResourceViewComponent {
    protected readonly text = injectUiText();
    /**
     * The owning view decides when to start or cancel the query.
     */
    readonly resource = input.required<UiResource<unknown>>();
    /**
     * Override only the empty state. Omit to follow the current language.
     */
    readonly emptyText = input<string>();
}
