import { DestroyRef, computed, inject, signal, untracked, type Signal } from '@angular/core';

/**
 * A loader receives the exact query and the previous page's opaque cursor. The signal is aborted
 * when the request is superseded, the popup closes or the owner is destroyed.
 */
export interface UiOptionRequest {
    readonly query: string;
    readonly cursor: string | null;
    readonly signal: AbortSignal;
}

/**
 * One normalized response. Preserve empty cursor strings and use null or omission to finish.
 * @typeParam T Option type accepted by the consuming Select, Combobox or Command.
 */
export interface UiOptionPage<T> {
    readonly items: readonly T[];
    readonly next?: string | null;
}

export type UiOptionStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';

/**
 * Transport-neutral option state. The host owns the opened state and the selected value.
 */
export interface UiAsyncOptions<T> {
    readonly items: Signal<readonly T[]>;
    readonly query: Signal<string>;
    readonly status: Signal<UiOptionStatus>;
    readonly error: Signal<unknown>;
    readonly hasMore: Signal<boolean>;

    /**
     * Starts a fresh query and clears stale results. Failures are reported through status and error.
     */
    search(query: string): Promise<void>;

    /**
     * Appends the next page. Repeated requests are ignored while a page is in flight.
     */
    more(): Promise<void>;

    /**
     * Retries the most recent failed page without dropping successful pages.
     */
    retry(): Promise<void>;

    /**
     * Abort pending work and clear the result set when the caller closes the list.
     */
    cancel(): void;
}

/**
 * Creates an independent search session in the owner's injection context. An identity check guards
 * commits even if a transport ignores AbortSignal. The session never opens a panel or changes a
 * selection in response to network traffic.
 * @param load Application adapter that validates and maps remote data before returning it.
 */
export function createUiAsyncOptions<T>(
    load: (request: UiOptionRequest) => Promise<UiOptionPage<T>>,
): UiAsyncOptions<T> {
    const owner = inject(DestroyRef);
    const items = signal<readonly T[]>([]);
    const query = signal('');
    const status = signal<UiOptionStatus>('idle');
    const error = signal<unknown>(null);
    const next = signal<string | null>(null);
    const hasMore = computed(
        () => next() !== null && (status() === 'ready' || status() === 'empty'),
    );
    const consumed = new Set<string>();
    let current: AbortController | null = null;
    let generation = 0;

    /**
     * Invalidate work before notifying abort listeners. They can synchronously close the
     * popup or start a newer search, in which case the interrupted search must stop here.
     * @returns Whether the caller still owns this session after cancellation.
     */
    function reset(): boolean {
        const started = ++generation;
        const pending = current;
        current = null;
        query.set('');
        items.set([]);
        status.set('idle');
        error.set(null);
        next.set(null);
        consumed.clear();
        pending?.abort();
        return started === generation && !owner.destroyed;
    }

    /**
     * Keep reads from application abort handlers outside any effect that closes this list.
     */
    function cancel(): void {
        untracked(reset);
    }

    /**
     * Keep the last committed cursor on failure. A successful retry appends a page exactly once.
     */
    async function request(): Promise<void> {
        if (owner.destroyed || current) {
            return;
        }
        const controller = new AbortController();
        current = controller;
        const cursor = next();
        status.set('loading');
        error.set(null);
        try {
            const page = await load({ query: query(), cursor, signal: controller.signal });
            if (current !== controller) {
                return;
            }
            if (page.next != null && (page.next === cursor || consumed.has(page.next))) {
                throw new Error('The options loader returned a repeated page cursor.');
            }
            const updated = cursor === null ? [...page.items] : [...items(), ...page.items];
            if (cursor !== null) {
                consumed.add(cursor);
            }
            items.set(updated);
            next.set(page.next ?? null);
            status.set(updated.length ? 'ready' : 'empty');
        } catch (reason: unknown) {
            if (current === controller) {
                error.set(reason);
                status.set('error');
            }
        } finally {
            if (current === controller) {
                current = null;
            }
        }
    }

    owner.onDestroy(cancel);
    return {
        items: items.asReadonly(),
        query: query.asReadonly(),
        status: status.asReadonly(),
        error: error.asReadonly(),
        hasMore,
        /**
         * Each input supersedes both the current page and any in-flight continuation.
         * A calling effect tracks its own query. Reading our cursor or the loader's signals
         * must never register pagination as a reason to restart the search.
         */
        search(value: string): Promise<void> {
            return untracked(() => {
                if (owner.destroyed || !reset()) {
                    return Promise.resolve();
                }
                query.set(value);
                return request();
            });
        },
        /**
         * Load only an outstanding cursor from a committed page.
         */
        more(): Promise<void> {
            return untracked(() => (hasMore() ? request() : Promise.resolve()));
        },
        /**
         * Errors retain the failed cursor and previously committed options.
         */
        retry(): Promise<void> {
            return untracked(() => (status() === 'error' ? request() : Promise.resolve()));
        },
        cancel,
    };
}
