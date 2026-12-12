import { isPlatformBrowser } from '@angular/common';
import {
    DestroyRef, PLATFORM_ID, afterRenderEffect, computed, inject, signal, untracked, type Signal,
} from '@angular/core';
import {
    createAsyncOptions, type AsyncOptions, type AsyncOptionsContext, type AsyncOptionsState, type AsyncOptionsStatus,
} from '@ui-sdk/core/async-options';

/**
 * A Combobox option with a stable key and an accessible label.
 */
export interface UiSdkAsyncOption {
    readonly value: string;
    readonly label: string;
    readonly disabled?: boolean;
}

/**
 * A cancellation signal for stale searches and a zero-based page number.
 */
export type UiSdkAsyncOptionsContext = AsyncOptionsContext;

/**
 * A page of results. When hasMore is true, the caller can request the next page.
 */
export interface UiSdkAsyncOptionsPage<Item> {
    readonly items: readonly Item[];
    readonly hasMore?: boolean;
}

/**
 * Configures a single data source. The Angular view owns the search and open state signals.
 */
export interface UiSdkAsyncOptionsConfig<Item extends UiSdkAsyncOption> {
    /** Reads the open state. Closing the Combobox cancels the current request. */
    readonly open: () => boolean | null;
    /** Reads the unmodified query from the model bound to inputValue. */
    readonly query: () => string;
    /** Time in milliseconds to wait after typing stops. The SDK defaults to 200 ms. */
    readonly debounce?: number;
    /** Loads a page of unique values. Pass the cancellation signal directly to fetch. */
    readonly load: (query: string, context: UiSdkAsyncOptionsContext) =>
        Promise<readonly Item[] | UiSdkAsyncOptionsPage<Item>>;
}

/**
 * Exposes options and request status to the template. The Combobox retains control of the form
 * value and keyboard selection.
 */
export interface UiSdkAsyncOptions<Item extends UiSdkAsyncOption> {
    /** Results accepted for the current query, in server order. */
    readonly items: Signal<readonly Item[]>;
    readonly status: Signal<AsyncOptionsStatus>;
    readonly hasMore: Signal<boolean>;
    readonly error: Signal<unknown>;
    /**
     * Checks that the option still matches the current query before updating the form. Bind this
     * function directly to the corresponding Combobox input.
     */
    readonly canSelect: (value: string, query: string) => boolean;
    /** Retries the failed page without discarding earlier results for this query. */
    readonly retry: () => void;
    /** Appends the next page when the server sets hasMore. */
    readonly loadMore: () => void;
}

/**
 * Creates a data source in the injection context of the view that owns the search field and list.
 * @param options Page loader and current panel state.
 * @returns Options, selection guard, and pagination controls.
 */
export function createUiSdkAsyncOptions<Item extends UiSdkAsyncOption>(
    options: UiSdkAsyncOptionsConfig<Item>,
): UiSdkAsyncOptions<Item> {
    return new RemoteOptions(options);
}

/**
 * Binds an open list to one SDK search session. Closing the list cancels pending requests and
 * unsubscribes. Angular retains the text and selection.
 */
class RemoteOptions<Item extends UiSdkAsyncOption> implements UiSdkAsyncOptions<Item> {
    private readonly state = signal<AsyncOptionsState<Item> | null>(null);
    private readonly loadedQuery = signal<string | null>(null);
    private controller: AsyncOptions<Item> | null = null;
    private unsubscribe: (() => void) | null = null;
    private readonly current = computed(() => {
        const state = this.state();
        return this.options.open() && state?.query === this.options.query() ? state : null;
    });

    readonly items = computed<readonly Item[]>(() => {
        const state = this.current();
        return state && state.query === this.loadedQuery() ? state.items : [];
    });
    readonly status = computed<AsyncOptionsStatus>(() => {
        const state = this.state();
        if (!state || !this.options.open()) {
            return 'idle';
        }
        return state.query === this.options.query() ? state.status : 'loading';
    });
    readonly error = computed<unknown>(() => this.current()?.error);
    readonly hasMore = computed(() => {
        const state = this.current();
        return state !== null && state.query === this.loadedQuery() && state.hasMore;
    });
    private readonly selectable = computed(() =>
        new Set(this.items().filter(item => !item.disabled).map(item => item.value)),
    );

    /**
     * Recheck on activation. An old option can still receive a click while the new query is
     * loading.
     */
    readonly canSelect = (value: string, query: string): boolean =>
        this.current()?.query === query && this.selectable().has(value);

    /**
     * Subscribe after the first browser render. Closing the panel or destroying the view cancels
     * both in-flight requests and debounced searches.
     */
    constructor(private readonly options: UiSdkAsyncOptionsConfig<Item>) {
        if (isPlatformBrowser(inject(PLATFORM_ID))) {
            afterRenderEffect(() => {
                const query = options.open() ? options.query() : null;
                untracked(() => this.syncQuery(query));
            });
            inject(DestroyRef).onDestroy(() => this.stop());
        }
    }

    /**
     * Appends results after the previous request finishes. Repeated clicks during a load share the
     * pending request.
     */
    loadMore(): void {
        if (this.status() === 'idle' && this.hasMore()) {
            this.controller?.loadMore();
        }
    }

    /**
     * Retries the failed search or page request. Earlier pages stay visible while a later page
     * reloads.
     */
    retry(): void {
        if (this.status() !== 'error') {
            return;
        }
        if (this.hasMore()) {
            this.controller?.loadMore();
        } else {
            this.controller?.reload();
        }
    }

    /**
     * Fetches the first page immediately and lets the SDK debounce subsequent edits. A new query
     * makes previous results ineligible for selection.
     */
    private syncQuery(query: string | null): void {
        if (query === null) {
            this.stop();
            return;
        }
        if (this.controller) {
            if (this.controller.getState().query !== query) {
                this.loadedQuery.set(null);
                this.controller.setQuery(query);
            }
            return;
        }

        let lastLoadedPage = -1;
        const controller = createAsyncOptions<Item>(async (text, context) => {
            // The SDK increments page on every loadMore attempt, including retries. Advance our
            // page only after accepting the response.
            const page = context.page === 0 ? 0 : lastLoadedPage + 1;
            const result = await this.options.load(text, { page, signal: context.signal });
            if (!context.signal.aborted) {
                lastLoadedPage = page;
            }
            return 'items' in result
                ? { items: [...result.items], hasMore: result.hasMore ?? false }
                : [...result];
        }, this.options.debounce === undefined ? { query } : { query, debounce: this.options.debounce });
        this.controller = controller;
        this.unsubscribe = controller.subscribe(() => {
            const state = controller.getState();
            if (state.status === 'idle') {
                this.loadedQuery.set(state.query);
            }
            this.state.set(state);
        });
        controller.reload();
    }

    /**
     * Detach the old session before aborting it so a late response cannot populate the next list.
     */
    private stop(): void {
        this.unsubscribe?.();
        this.unsubscribe = null;
        this.controller?.cancel();
        this.controller = null;
        this.state.set(null);
        this.loadedQuery.set(null);
    }
}
