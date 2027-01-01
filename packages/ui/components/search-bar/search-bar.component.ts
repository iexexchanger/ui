import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { preventUiDefault } from '../../utils/activation';
import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    model,
    output,
    linkedSignal,
    inject,
} from '@angular/core';
import { UiIdGenerator } from '../../utils/id-generator';

/**
 * Submit an explicit search or reuse one of the host-approved suggestions. Recent queries
 * live in memory only when the owner opts in. No ambient storage or HTML interpretation.
 */
@Component({
    selector: 'ui-search-bar',
    imports: [UiDraftValueDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div role="search" [attr.aria-label]="localizedLabel()">
            <input
                #editor
                type="search"
                [attr.list]="choices().length ? id : null"
                [attr.aria-label]="localizedLabel()"
                [placeholder]="localizedLabel()"
                [uiDraftValue]="query()"
                (input)="query.set(editor.value)"
                (keydown.enter)="enter($event)"
                autocomplete="off"
            />
            <button type="button" (click)="submit()" [disabled]="!query().trim()">
                {{ localizedLabel() }}
            </button>
            @if (history().length) {
                <button type="button" (click)="history.set([])">{{ localizedClearLabel() }}</button>
            }
            <datalist [id]="id">
                @for (choice of choices(); track choice) {
                    <option [value]="choice"></option>
                }
            </datalist>
        </div>
    `,
    styles: `
        div {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.5rem;
        }
        input,
        button {
            min-block-size: 44px;
            max-width: 100%;
            border: 1px solid var(--border);
            border-radius: var(--radius);
            padding: 0.5rem 0.75rem;
            overflow-wrap: anywhere;
        }
        input {
            flex: 1 1 10rem;
            min-width: 0;
        }
        button:disabled {
            opacity: 0.55;
        }
    `,
})
export class UiSearchBarComponent {
    /** Raw editor value, including unfinished input. */
    readonly query = model('');
    /** Accessible name for the field, region and submission action. */
    readonly label = input('Search');
    protected readonly localizedLabel = uiLabel(
        this.label, 'ui.searchBar.label', 'Search', 'Поиск',
    );
    /** Additional suggestions supplied by the application. */
    readonly suggestions = input<readonly string[]>([]);
    /**
     * Retain at most this many recent queries in memory. Reducing the limit discards
     * older entries. Zero (the default) clears history and disables collection.
     */
    readonly historyLimit = input(0);
    /** Removes only this instance's local entries. */
    readonly clearLabel = input('Clear history');
    protected readonly localizedClearLabel = uiLabel(
        this.clearLabel, 'ui.searchBar.clearLabel', 'Clear history', 'Очистить историю',
    );
    /** A trimmed non-empty query, submitted once by Enter or a click. */
    readonly submitted = output<string>();
    protected readonly id = inject(UiIdGenerator).getId('ui-search-');
    private readonly limit = computed(() => {
        const limit = this.historyLimit();
        return Number.isFinite(limit) ? Math.max(0, Math.trunc(limit)) : 0;
    });
    protected readonly history = linkedSignal<number, readonly string[]>({
        source: this.limit,
        computation: (limit, previous) => previous?.value.slice(0, limit) ?? [],
    });
    protected readonly choices = computed(() =>
        Array.from(new Set([...this.history(), ...this.suggestions()])),
    );
    /**
     * Preserve the IME confirmation key and avoid double submission inside native forms.
     */
    protected enter(event: Event): void {
        if (!(event instanceof KeyboardEvent) || event.isComposing || event.defaultPrevented)
            return;
        preventUiDefault(event);
        this.submit();
    }
    /**
     * De-duplicate recent searches while preserving the most recent spelling.
     */
    protected submit(): void {
        const text = this.query().trim();
        if (!text) return;
        const limit = this.limit();
        if (limit > 0) {
            this.history.update((previous) =>
                [text, ...previous.filter((item) => item !== text)].slice(0, limit),
            );
        }
        this.submitted.emit(text);
    }
}
