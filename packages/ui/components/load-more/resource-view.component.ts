import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';
import type { UiResource } from '../../core/behavior/resource';
import { injectUiText } from '../../utils/locale';
import { UiButtonComponent } from '../button/button.component';
import { UiLoadMoreComponent } from './load-more.component';

/**
 * Show loading, empty and failure states around a list, tree, table or detail view.
 * Successful rows remain mounted while refreshing or retrying the next page.
 * A page with no visible rows can still offer a cursor to continue the search.
 * When a focused action disappears, the view holds focus until the next action is ready.
 * Moving to another control while waiting cancels the handoff.
 */
@Component({
    selector: 'ui-resource-view',
    imports: [UiButtonComponent, UiLoadMoreComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        'data-slot': 'resource-view',
        tabindex: '-1',
        '(blur)': 'focusOwner.set(null)',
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
            <button #action type="button" uiButton variant="outline" (click)="request('retry')">
                {{ text('ui.resource.retry', 'Retry', 'Retry', 'Повторить') }}
            </button>
        } @else if (source.hasMore()) {
            <ui-load-more #action visible (loadMore)="request('more')" />
        }
    `,
})
export class UiResourceViewComponent {
    private readonly host = inject(ElementRef<HTMLElement>).nativeElement;
    protected readonly text = injectUiText();

    /**
     * The owning view decides when to start or cancel the query.
     */
    readonly resource = input.required<UiResource<unknown>>();
    /**
     * Override only the empty state. Omit to follow the current language.
     */
    readonly emptyText = input<string>();

    private readonly action = viewChild('action', { read: ElementRef<HTMLElement> });
    protected readonly focusOwner = signal<UiResource<unknown> | null>(null);

    /**
     * Wait for Angular to render the replacement button. The last page leaves focus on the
     * results, and a new resource or a user leaving the view takes precedence over restoration.
     */
    constructor() {
        afterRenderEffect(() => {
            const owner = this.focusOwner();
            if (!owner) {
                return;
            }
            const current = owner === this.resource();
            if (current && owner.loading()) {
                return;
            }

            this.focusOwner.set(null);
            if (current && this.host.matches(':focus')) {
                this.pageButton()?.focus();
            }
        });
    }

    /**
     * Keep focus on a stable element while the loading state replaces the activated control.
     * Pointer actions that left focus elsewhere must not interrupt editing.
     */
    protected request(action: 'more' | 'retry'): void {
        const source = this.resource();
        if (this.pageButton()?.matches(':focus')) {
            this.focusOwner.set(source);
            this.host.focus({ preventScroll: true });
        }
        void source[action]();
    }

    /**
     * Retry is a native button. Load More hosts its own button inside the component.
     * Restrict the lookup to the action so buttons inside projected items are never considered.
     */
    private pageButton(): HTMLElement | undefined {
        const action = this.action()?.nativeElement;
        return action?.querySelector('button') ?? action;
    }
}
