import { DOCUMENT } from '@angular/common';
import {
    DestroyRef,
    InjectionToken,
    afterRenderEffect,
    computed,
    effect,
    inject,
    signal,
    untracked,
    type Provider,
    type Signal,
} from '@angular/core';
import { UI_LOCALE } from '../../utils/locale';
import {
    createUiAsyncOptions,
    type UiOptionStatus,
    type UiOptionPage,
    type UiOptionRequest,
} from './async-options';
import { injectUiErrors, type UiIssue } from './errors';
import { UI_PROFILE } from './profile';
import { UiReadPool, type UiRead } from './read-pool';

/**
 * Defaults apply to idempotent reads only. No persistence or shared requests by default.
 */
export interface UiResourceDefaults {
    /**
     * Reuse a completed page for this many milliseconds.
     * @defaultValue 0
     */
    readonly cacheTime?: number;
    /**
     * Share matching in-flight reads for the same loader.
     * @defaultValue false
     */
    readonly deduplicate?: boolean;
    /**
     * Additional attempts after a failed read, capped at three.
     * @defaultValue 0
     */
    readonly retry?: number;
    /**
     * Wait for typing to pause before searching, in milliseconds.
     * @defaultValue 0
     */
    readonly debounce?: number;
    /**
     * Retry the last failed read when the browser comes online.
     * @defaultValue false
     */
    readonly reconnect?: boolean;
    /**
     * Stable tenant and account key. Update on login and logout.
     * @defaultValue Current injector and language
     */
    readonly scope?: Signal<string>;
}

/**
 * A named, paged data source. Validate untrusted data in the application loader.
 */
export interface UiResourceOptions<T> extends UiResourceDefaults {
    /**
     * Restart an active read on profile or locale changes. Only use with non-private
     * query text such as a dependent list of choices. Defaults to false.
     */
    readonly reloadOnScopeChange?: boolean;
    readonly key: string;
    readonly loader: UiRead<T>;
}

export type UiResourceStatus = UiOptionStatus | 'cancelled' | 'refreshing';

type ResourceAction = 'search' | 'more' | 'retry' | 'refresh';

/**
 * Search results for an option list, tree, table or master/detail view.
 * The view owns the selected value and decides when to open or close.
 */
export interface UiResource<T> {
    readonly status: Signal<UiResourceStatus>;
    readonly items: Signal<readonly T[]>;
    readonly loading: Signal<boolean>;
    readonly query: Signal<string>;
    readonly issue: Signal<UiIssue | null>;
    readonly hasMore: Signal<boolean>;
    /**
     * Replace a search, cancelling the previous page.
     */
    search(query: string): Promise<void>;
    /**
     * Bypass the cached pages for this query while keeping the last successful rows on screen.
     */
    refresh(): Promise<void>;
    /**
     * Append a page once without disturbing selection.
     */
    more(): Promise<void>;
    /**
     * Retry only the failed page.
     */
    retry(): Promise<void>;
    /**
     * Release the current request and its visible data.
     */
    cancel(): void;
}

const UI_RESOURCES = new InjectionToken<UiResourceDefaults>('UI_RESOURCES', {
    providedIn: 'root',
    factory: () => ({}),
});

/**
 * Configure optional caching, request sharing and recovery within an injector.
 * @example provideUiResources({ deduplicate: true, cacheTime: 15000 })
 */
export function provideUiResources(settings: UiResourceDefaults): Provider {
    return {
        provide: UI_RESOURCES,
        useFactory: (): UiResourceDefaults => ({
            ...inject(UI_RESOURCES, { optional: true, skipSelf: true }),
            ...settings,
        }),
    };
}

/**
 * Clear timers on abort, including retry delays and pending input debounces.
 */
function pause(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            signal.removeEventListener('abort', abort);
            resolve();
        }, ms);
        /**
         * Stop waiting immediately so a closed panel never starts another read.
         */
        function abort(): void {
            clearTimeout(timer);
            reject(signal.reason);
        }
        signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) abort();
    });
}

/**
 * Bind a request session to the current component. It starts on search or refresh,
 * never during construction. Use the same loader reference and scope to share reads.
 */
export function injectUiResource<T>(options: UiResourceOptions<T>): UiResource<T> {
    const policy = { ...inject(UI_RESOURCES), ...options };
    const owner = inject(DestroyRef);
    const pool = inject(UiReadPool);
    const locale = inject(UI_LOCALE);
    const errors = injectUiErrors();
    const profile = inject(UI_PROFILE, { optional: true })?.options;
    const namespace = computed(
        () =>
            JSON.stringify([
                options.key,
                profile?.application,
                profile?.account(),
                policy.scope?.() ?? '',
                locale().locale ?? '',
            ]) + '|',
    );
    const ttl = Number.isSafeInteger(policy.cacheTime) ? Math.max(0, policy.cacheTime ?? 0) : 0;
    const retries = Number.isSafeInteger(policy.retry)
        ? Math.max(0, Math.min(3, policy.retry ?? 0))
        : 0;
    const cancelled = signal(false);
    const retained = signal<readonly T[] | null>(null);
    const active = signal(untracked(namespace));
    const stale = computed(() => namespace() !== active());
    let currentAction: ResourceAction = 'search';
    let generation = 0;

    /**
     * Capture the active scope before waiting. A profile can change after a timer
     * fires but before Angular runs the effect that cancels the previous request.
     */
    async function load(request: UiOptionRequest): Promise<UiOptionPage<T>> {
        const prefix = active();
        const action = currentAction;
        /**
         * Check the live namespace at dispatch, including the pool's queued microtask.
         */
        function isCurrent(): boolean {
            return prefix === namespace();
        }
        if (action === 'search' && policy.debounce && policy.debounce > 0) {
            await pause(policy.debounce, request.signal);
        }
        for (let attempt = 0; ; attempt++) {
            request.signal.throwIfAborted();
            if (!isCurrent()) {
                throw new DOMException('The resource scope changed.', 'AbortError');
            }
            try {
                if (ttl || policy.deduplicate) {
                    return await pool.read(options.loader, request, {
                        scope: prefix,
                        ttl,
                        share: !!policy.deduplicate,
                        refresh: action === 'refresh' && attempt === 0,
                        retry: action === 'retry' || attempt > 0,
                        isCurrent,
                    });
                }
                return await options.loader(request);
            } catch (reason) {
                if (
                    request.signal.aborted ||
                    !isCurrent() ||
                    attempt >= retries ||
                    (reason instanceof Error && reason.name === 'AbortError')
                ) {
                    throw reason;
                }
                await pause(150 * 2 ** attempt, request.signal);
            }
        }
    }

    const session = createUiAsyncOptions(load);
    const status = computed<UiResourceStatus>(() => {
        if (stale() || cancelled()) return 'cancelled';
        if (retained() && session.status() === 'loading') return 'refreshing';
        return session.status();
    });
    const loading = computed(() => status() === 'loading' || status() === 'refreshing');
    const items = computed(() => (stale() ? [] : (retained() ?? session.items())));

    /**
     * A page error belongs to the current view. Retry keeps earlier pages and the
     * original cursor, while refresh replaces the entire result only on success.
     * Reconnect events can arrive before the scope effect invalidates a failed read.
     */
    async function run(action: ResourceAction, query = ''): Promise<void> {
        if (
            owner.destroyed ||
            stale() ||
            (action === 'more' && !session.hasMore()) ||
            (action === 'retry' && session.status() !== 'error')
        ) {
            return;
        }
        const id = ++generation;
        cancelled.set(false);
        errors.clear();
        currentAction = action;
        if (action === 'search') retained.set(null);
        if (action === 'refresh' && items().length) retained.set(items());
        if (action === 'more') await session.more();
        else if (action === 'retry') await session.retry();
        else await session.search(action === 'refresh' ? session.query() : query);
        if (id !== generation || owner.destroyed || stale()) return;
        if (session.status() === 'error') errors.report(session.error(), 'list');
        else retained.set(null);
    }

    /**
     * Invalidate both retries and queued messages before releasing the transport.
     */
    function cancel(): void {
        generation++;
        retained.set(null);
        cancelled.set(true);
        errors.clear();
        session.cancel();
    }
    /**
     * Invalidate account data even without an explicit cancel from the consumer.
     */
    function syncScope(): void {
        const next = namespace();
        if (active() === next) return;
        pool.forget(options.loader, active());
        active.set(next);
        untracked(cancel);
    }
    effect(() => {
        const next = namespace();
        untracked(() => {
            if (active() === next) return;
            const resume = options.reloadOnScopeChange && session.status() !== 'idle';
            const query = session.query();
            syncScope();
            if (resume) void run('search', query);
        });
    });
    if (policy.reconnect) {
        const doc = inject(DOCUMENT);
        afterRenderEffect((cleanup) => {
            /**
             * Only retry a failed read. An idle or closed view stays idle.
             */
            const reconnect = (): void => {
                if (session.status() === 'error') void run('retry');
            };
            doc.defaultView?.addEventListener('online', reconnect);
            cleanup(() => doc.defaultView?.removeEventListener('online', reconnect));
        });
    }
    owner.onDestroy(cancel);
    return {
        status,
        items,
        loading,
        issue: computed(() => (stale() ? null : errors.issue())),
        hasMore: computed(() => !stale() && session.hasMore()),
        query: computed(() => (stale() ? '' : session.query())),
        search: (query) =>
            untracked(() => {
                syncScope();
                return run('search', query);
            }),
        refresh: () =>
            untracked(() => {
                syncScope();
                return run('refresh');
            }),
        more: () =>
            untracked(() => {
                syncScope();
                return run('more');
            }),
        retry: () =>
            untracked(() => {
                syncScope();
                return run('retry');
            }),
        cancel,
    };
}
