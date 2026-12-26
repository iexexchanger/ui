import { Injectable } from '@angular/core';
import type { UiOptionPage, UiOptionRequest } from './async-options';

export type UiRead<T> = (request: UiOptionRequest) => Promise<UiOptionPage<T>>;

/**
 * A retry can join a pending request but skips completed pages. A refresh starts a
 * new sequence, even when another reader is still fetching the previous first page.
 */
interface ReadPolicy {
    readonly scope: string;
    readonly ttl: number;
    readonly share: boolean;
    readonly refresh: boolean;
    readonly retry: boolean;
    readonly isCurrent: () => boolean;
}

/**
 * Shared work has its own cancellation controller. Consumers release their interest
 * independently, including when a transport does not observe cancellation.
 */
interface ReadEntry {
    readonly controller: AbortController;
    readonly promise: Promise<UiOptionPage<unknown>>;
    readonly readers: Set<() => boolean>;
    expiry: number;
}

/**
 * Bound completed responses per loader. Loader identity isolates unrelated endpoints
 * with the same human-readable key. The injector isolates applications and SSR requests.
 */
@Injectable({ providedIn: 'root' })
export class UiReadPool {
    private readonly loaders = new WeakMap<UiRead<unknown>, Map<string, ReadEntry>>();

    /**
     * Drop all pages of a scope or query without interrupting other live readers.
     */
    forget(loader: UiRead<unknown>, prefix: string): void {
        const entries = this.loaders.get(loader);
        if (!entries) return;
        for (const key of entries.keys()) {
            if (key.startsWith(prefix)) entries.delete(key);
        }
    }

    /**
     * Cache only successful reads. Whenever the first page is fetched again, drop
     * later pages because their individual expiration times can outlast the first.
     */
    read<T>(
        loader: UiRead<T>,
        request: UiOptionRequest,
        policy: ReadPolicy,
    ): Promise<UiOptionPage<T>> {
        const { scope, ttl, share, retry, refresh, isCurrent } = policy;
        const query = scope + JSON.stringify([request.query, ttl, share]) + '|';
        const key = query + JSON.stringify(request.cursor);
        const entries = this.loaders.get(loader) ?? new Map<string, ReadEntry>();
        this.loaders.set(loader, entries);
        let entry = refresh ? undefined : entries.get(key);
        if (entry && (entry.expiry === 0 ? !share : retry || entry.expiry <= Date.now())) {
            entry = undefined;
        }
        if (!entry) {
            if (request.cursor === null && (ttl || refresh)) {
                this.forget(loader, query);
            }
            const controller = new AbortController();
            const readers = new Set<() => boolean>();
            /**
             * Readers can change scope independently before dispatch. A request
             * still belongs to its original scope while any subscriber remains there.
             */
            function hasCurrentReader(): boolean {
                for (const current of readers) {
                    if (current()) return true;
                }
                return false;
            }
            const promise = Promise.resolve().then(() => {
                if (!hasCurrentReader()) {
                    controller.abort();
                }
                controller.signal.throwIfAborted();
                return loader({ ...request, signal: controller.signal });
            });
            const created: ReadEntry = { controller, promise, readers, expiry: 0 };
            entry = created;
            entries.set(key, created);
            /**
             * Evicted and aborted reads must not delete a newer read of the same page.
             */
            const remove = (): void => {
                if (entries.get(key) === created) entries.delete(key);
            };
            void promise.then(() => {
                created.expiry = Date.now() + ttl;
                if (!ttl || controller.signal.aborted || !hasCurrentReader()) remove();
                for (const [id, item] of entries) {
                    if (item.expiry && (item.expiry <= Date.now() || entries.size > 64))
                        entries.delete(id);
                }
            }, remove);
        }
        const active = entry;
        active.readers.add(isCurrent);
        return new Promise<UiOptionPage<T>>((resolve, reject) => {
            /**
             * The last active subscriber owns cancellation. Settle its local promise
             * immediately even if the shared loader never responds.
             */
            function release(): void {
                if (!active.readers.delete(isCurrent)) return;
                request.signal.removeEventListener('abort', abort);
                if (!active.readers.size && !active.expiry) {
                    if (entries.get(key) === active) entries.delete(key);
                    active.controller.abort();
                }
            }
            /**
             * A canceled consumer cannot publish the result to its option session.
             */
            function abort(): void {
                release();
                reject(request.signal.reason);
            }
            request.signal.addEventListener('abort', abort, { once: true });
            if (request.signal.aborted) abort();
            // Entries are partitioned by the exact loader function that produces T.
            const typed = active.promise as Promise<UiOptionPage<T>>;
            void typed.then(
                (value) => {
                    release();
                    resolve(value);
                },
                (reason) => {
                    release();
                    reject(reason);
                },
            );
        });
    }
}
