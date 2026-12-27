type SearchWorker = Pick<
    Worker,
    'postMessage' | 'terminate' | 'addEventListener' | 'removeEventListener'
>;

/**
 * Caller-owned policy for an isolated search. Set the threshold from a representative profile.
 * Absent settings keep the entire operation on the current thread, including during SSR.
 */
export interface UiLocalSearchOptions {
    /**
     * Rejects pending work with the cancellation reason when the host abandons this query.
     */
    readonly signal?: AbortSignal;
    /**
     * Set a positive count to opt into worker searches at or above this many entries.
     * Omitting the threshold keeps the search on the calling thread.
     */
    readonly workerThreshold?: number;
    /**
     * Creates a dedicated worker per request. The search terminates it on every completion path.
     */
    readonly createWorker?: () => SearchWorker;
}

/**
 * Matches user-visible text after compatibility normalization and lowercase conversion.
 * @param rows One immutable display string per record, in original order.
 * @param query Surrounding whitespace is ignored. A blank query matches the entire list.
 * @returns Original zero-based positions in ascending order, including duplicate labels.
 * @throws TypeError when a row is missing or its label is not a string.
 */
export function findLocalRows(rows: readonly string[], query: string): number[] {
    const key = normalizeQuery(query);
    const result: number[] = [];
    for (let index = 0; index < rows.length; index++) {
        const label = readLabel(rows[index], index);
        if (!key || normalizeLabel(label).includes(key)) {
            result.push(index);
        }
    }
    return result;
}

/**
 * Reject out-of-range, repeated, unordered or missing positions before publishing worker data.
 * Iteration also visits empty slots in sparse arrays, which an Array.every check would skip.
 * @param data Untrusted message payload from the dedicated worker.
 * @param count Number of labels in the original request.
 */
function validPositions(data: unknown, count: number): data is number[] {
    if (!Array.isArray(data) || data.length > count) return false;
    let previous = -1;
    for (const value of data) {
        if (
            typeof value !== 'number' ||
            !Number.isSafeInteger(value) ||
            value <= previous ||
            value >= count
        ) {
            return false;
        }
        previous = value;
    }
    return true;
}

/**
 * Resolves matching positions locally or in one isolated worker. The host supplies the worker
 * factory to keep its entry point out of applications that never request background searches.
 *
 * @param rows A snapshot of searchable display labels. Keep it immutable during the request.
 * @param query Search text, normalized in the selected execution context.
 * @param options Measurement-based threshold, optional dedicated worker factory and cancellation.
 * @returns Original positions in ascending order.
 * @throws Rejects with the abort reason, worker failure or an invalid result error.
 */
export async function searchLocalRows(
    rows: readonly string[],
    query: string,
    options: UiLocalSearchOptions = {},
): Promise<readonly number[]> {
    const { signal, workerThreshold, createWorker } = options;
    signal?.throwIfAborted();
    validateThreshold(workerThreshold);
    if (workerThreshold === undefined || !createWorker || rows.length < workerThreshold) {
        return findLocalRows(rows, query);
    }
    const worker = createWorker();
    const listeners = new AbortController();
    const subscription = { signal: listeners.signal };
    try {
        return await new Promise<readonly number[]>((resolve, reject) => {
            signal?.addEventListener('abort', () => reject(signal.reason), subscription);
            signal?.throwIfAborted();
            worker.addEventListener(
                'message',
                (event: MessageEvent<unknown>) => {
                    const values = event.data;
                    if (validPositions(values, rows.length)) {
                        resolve(values);
                    } else {
                        reject(new Error('Invalid local search result.'));
                    }
                },
                subscription,
            );
            worker.addEventListener(
                'error',
                () => reject(new Error('Local search failed.')),
                subscription,
            );
            worker.addEventListener(
                'messageerror',
                () => reject(new Error('Invalid worker message.')),
                subscription,
            );
            worker.postMessage({ rows, query });
        });
    } finally {
        listeners.abort();
        worker.terminate();
    }
}

/**
 * Median timings in milliseconds for one representative data size on the target device.
 * Worker time includes transfers. Main-thread time counts only work on the caller's thread.
 */
export interface UiSearchMeasurement {
    readonly size: number;
    readonly localMs: number;
    readonly workerMs: number;
    readonly workerMainMs: number;
}

/**
 * Selects an execution strategy once per dataset. A worker factory alone never offloads work.
 */
export interface UiSearchSessionOptions {
    /**
     * Creates one dedicated worker on first use. A failed worker is replaced on the next query.
     */
    readonly createWorker?: () => SearchWorker;
    /**
     * Positive row count at which a worker becomes worthwhile. Overrides measurements.
     */
    readonly workerThreshold?: number;
    /**
     * Optional medians ordered by increasing row count. Both worker timings must beat local
     * execution at the chosen size and at every larger sample.
     */
    readonly measurements?: readonly UiSearchMeasurement[];
}

/**
 * Indexed text search over a fixed order of rows. Each call replaces the previous request.
 * Dispose the session when the owning list is destroyed or its row order changes.
 */
export interface UiSearchSession {
    readonly strategy: 'local' | 'worker';
    /**
     * Resolves a frozen array of original positions. Superseded searches reject with AbortError.
     * @param query Display text with Unicode compatibility folding and ignored outer whitespace.
     * @param signal Optional per-request cancellation whose reason is forwarded to the caller.
     */
    search(query: string, signal?: AbortSignal): Promise<readonly number[]>;
    /**
     * Replaces one label in place. A change to its normalized text cancels the active search
     * and clears matches. Equivalent text leaves any active request alone.
     * @throws RangeError for a position outside the original snapshot.
     */
    update(index: number, label: string): void;
    /**
     * Rejects outstanding work with AbortError and keeps the index available for the next query.
     */
    cancel(): void;
    /**
     * Releases the snapshot and any worker. Safe to repeat. Further searches and edits fail.
     */
    dispose(): void;
}

/**
 * Keeps the cancellation listener and any scheduled scan owned by a single request.
 */
interface PendingSearch {
    readonly id: number;
    readonly key: string;
    readonly listeners: AbortController;
    readonly resolve: (positions: readonly number[]) => void;
    readonly reject: (reason: unknown) => void;
    sentToWorker?: boolean;
    timer?: ReturnType<typeof setTimeout>;
}

/**
 * Checks explicit policies before deciding whether a factory is available in this environment.
 */
function validateThreshold(threshold: number | undefined): void {
    if (threshold !== undefined && (!Number.isSafeInteger(threshold) || threshold < 1)) {
        throw new RangeError('Expected a positive integer worker threshold.');
    }
}

/**
 * Ignore isolated wins at small sizes if a larger sample lost on latency or main-thread time.
 * Invalid samples must never silently enable a worker.
 */
function measuredThreshold(measurements: readonly UiSearchMeasurement[]): number | undefined {
    let previous = 0;
    let threshold: number | undefined;
    for (const sample of measurements) {
        if (!Number.isSafeInteger(sample?.size) || sample.size <= previous) {
            throw new RangeError('Expected strictly increasing positive row counts.');
        }
        previous = sample.size;
        const timings = [sample.localMs, sample.workerMs, sample.workerMainMs];
        if (timings.some((time) => !Number.isFinite(time) || time < 0)) {
            throw new RangeError('Expected finite, nonnegative search timings.');
        }
        if (sample.workerMs < sample.localMs && sample.workerMainMs < sample.localMs) {
            threshold ??= sample.size;
        } else {
            threshold = undefined;
        }
    }
    return threshold;
}

/**
 * Rejects sparse slots and malformed updates before they can change stable row positions.
 */
function readLabel(label: unknown, index: number): string {
    if (typeof label !== 'string') {
        throw new TypeError('Expected a text label at row ' + index + '.');
    }
    return label;
}

/**
 * Preserve internal and outer label spacing while folding Unicode and case for substring tests.
 */
function normalizeLabel(label: string): string {
    return label.normalize('NFKC').toLowerCase();
}

/**
 * Normalize before trimming so compatibility whitespace behaves the same in both search modes.
 */
function normalizeQuery(query: string): string {
    return query.normalize('NFKC').trim().toLowerCase();
}

/**
 * Owns a private label snapshot. Worker sessions keep raw labels for recovery, while local
 * sessions normalize once on ingestion and only touch edited positions afterward.
 */
class IndexedSearchSession implements UiSearchSession {
    readonly strategy: 'local' | 'worker';
    private readonly rows: string[] = [];
    private factory: (() => SearchWorker) | undefined;
    private worker: SearchWorker | undefined;
    private workerListeners: AbortController | undefined;
    private previous: { key: string; positions: readonly number[] } | undefined;
    private active: PendingSearch | undefined;
    private sequence = 0;
    private disposed = false;

    /**
     * Copies individual strings so mutations in the source array cannot invalidate cached matches.
     */
    constructor(rows: readonly string[], factory?: () => SearchWorker) {
        this.strategy = factory ? 'worker' : 'local';
        this.factory = factory;
        for (let index = 0; index < rows.length; index++) {
            this.rows.push(this.indexLabel(rows[index], index));
        }
    }

    /**
     * Equivalent queries reuse the last frozen result without copying it across threads.
     * Keep the microtask boundary so an immediate cancellation or edit still takes priority.
     * Register cancellation before the factory can abort its own request.
     */
    async search(query: string, signal?: AbortSignal): Promise<readonly number[]> {
        this.assertOpen();
        signal?.throwIfAborted();
        this.cancel();
        return new Promise<readonly number[]>((resolve, reject) => {
            const request: PendingSearch = {
                id: ++this.sequence,
                key: normalizeQuery(query),
                listeners: new AbortController(),
                resolve,
                reject,
            };
            this.active = request;
            signal?.addEventListener('abort', () => this.abort(signal.reason), {
                signal: request.listeners.signal,
            });
            try {
                const previous = this.previous;
                if (previous?.key === request.key) {
                    queueMicrotask(() => {
                        if (this.active === request) this.complete(previous.positions);
                    });
                } else if (this.factory) {
                    this.startWorker(request, query, this.factory);
                } else {
                    this.startLocal(request);
                }
            } catch (error) {
                this.failWorker(error);
            }
        });
    }

    /**
     * Validates the edit before cancelling unrelated work. Post just the changed position to a
     * running worker, or let the first search transfer the already updated snapshot.
     */
    update(index: number, label: string): void {
        this.assertOpen();
        if (!Number.isSafeInteger(index) || index < 0 || index >= this.rows.length) {
            throw new RangeError('Expected a position in the search snapshot.');
        }
        const value = this.indexLabel(label, index);
        const current = this.rows[index];
        if (value === current) return;
        if (this.strategy === 'worker' && normalizeLabel(value) === normalizeLabel(current)) return;
        this.cancel();
        try {
            this.worker?.postMessage({ type: 'update', index, label });
        } catch (error) {
            this.releaseWorker();
            throw error;
        }
        this.rows[index] = value;
        this.previous = undefined;
    }

    /**
     * Keeps a healthy worker and its index alive between cancelled requests.
     */
    cancel(): void {
        if (this.active) this.abort(new DOMException('Search cancelled.', 'AbortError'));
    }

    /**
     * Drops the factory as well as the index so a disposed session cannot retain its owner.
     */
    dispose(): void {
        this.disposed = true;
        this.cancel();
        this.releaseWorker();
        this.previous = undefined;
        this.rows.length = 0;
        this.factory = undefined;
    }

    /**
     * Distinguishes a disposed session from an empty but searchable snapshot.
     */
    private assertOpen(): void {
        if (this.disposed) throw new Error('Search session has been disposed.');
    }

    /**
     * Leaves normalization to the dedicated worker whenever it owns the index.
     */
    private indexLabel(label: string, index: number): string {
        const value = readLabel(label, index);
        return this.strategy === 'local' ? normalizeLabel(value) : value;
    }

    /**
     * Scans in bounded batches so cancellation and newer worker messages can interrupt large
     * queries. Only a completed scan can become the candidate set for a longer query.
     */
    private startLocal(request: PendingSearch): void {
        const { key } = request;
        const previous = this.previous;
        const candidates =
            previous && key.startsWith(previous.key) ? previous.positions : undefined;
        const count = candidates?.length ?? this.rows.length;
        const positions: number[] = [];
        let cursor = 0;

        /**
         * Check ownership after every yield, including the first microtask for same-turn edits.
         */
        const scan = (): void => {
            if (this.active !== request) return;
            const end = Math.min(cursor + 16_384, count);
            for (; cursor < end; cursor++) {
                const index = candidates?.[cursor] ?? cursor;
                if (!key || this.rows[index].includes(key)) positions.push(index);
            }
            if (cursor < count) {
                request.timer = setTimeout(scan, 0);
                return;
            }
            this.complete(Object.freeze(positions));
        };
        queueMicrotask(scan);
    }

    /**
     * Starts the worker lazily, retaining one set of message handlers until failure or disposal.
     */
    private startWorker(request: PendingSearch, query: string, factory: () => SearchWorker): void {
        if (!this.worker) {
            const worker = factory();
            if (this.active !== request) {
                worker.terminate();
                return;
            }
            this.worker = worker;
            this.workerListeners = new AbortController();
            const options = { signal: this.workerListeners.signal };
            worker.addEventListener(
                'message',
                (event: MessageEvent<unknown>) => this.receive(event.data),
                options,
            );
            worker.addEventListener(
                'error',
                () => this.failWorker(new Error('Local search failed.')),
                options,
            );
            worker.addEventListener(
                'messageerror',
                () => this.failWorker(new Error('Invalid worker message.')),
                options,
            );
            worker.postMessage({ type: 'init', rows: this.rows });
        }
        request.sentToWorker = true;
        this.worker.postMessage({ type: 'search', id: request.id, query });
    }

    /**
     * Ignores replies for earlier requests and rejects malformed results from a faulty worker.
     */
    private receive(data: unknown): void {
        if (!this.active?.sentToWorker) return;
        if (
            data &&
            typeof data === 'object' &&
            'id' in data &&
            typeof data.id === 'number' &&
            Number.isSafeInteger(data.id) &&
            data.id > 0
        ) {
            if (data.id < this.active.id) return;
            if (
                data.id === this.active.id &&
                'positions' in data &&
                validPositions(data.positions, this.rows.length)
            ) {
                this.complete(Object.freeze(data.positions));
                return;
            }
        }
        this.failWorker(new Error('Invalid local search result.'));
    }

    /**
     * Stops pending work without letting a broken transport replace the caller's abort reason.
     */
    private abort(reason: unknown): void {
        const request = this.detach();
        if (!request) return;
        request.reject(reason);
        if (!request.sentToWorker) return;
        try {
            this.worker?.postMessage({ type: 'cancel', id: request.id });
        } catch {
            this.releaseWorker();
        }
    }

    /**
     * Publish only completed, validated results. A cancelled scan or a late worker message
     * must never replace the last reusable result.
     */
    private complete(positions: readonly number[]): void {
        const request = this.detach();
        if (!request) return;
        this.previous = { key: request.key, positions };
        request.resolve(positions);
    }

    /**
     * Clears both asynchronous scan work and the external signal subscription on every exit.
     */
    private detach(): PendingSearch | undefined {
        const request = this.active;
        this.active = undefined;
        request?.listeners.abort();
        if (request?.timer !== undefined) clearTimeout(request.timer);
        return request;
    }

    /**
     * A failed transfer may leave the worker with an incomplete snapshot. Retry from scratch.
     */
    private failWorker(reason: unknown): void {
        this.detach()?.reject(reason);
        this.releaseWorker();
    }

    /**
     * Removes listeners before termination so stale events cannot invalidate a replacement.
     */
    private releaseWorker(): void {
        this.workerListeners?.abort();
        this.workerListeners = undefined;
        this.worker?.terminate();
        this.worker = undefined;
    }
}

/**
 * Creates a reusable index for a list with stable positions. Without both a factory and a
 * matching measured or explicit threshold, search stays on the calling thread, including SSR.
 *
 * @param rows Display labels copied in the order used to report matches.
 * @param options A caller-owned worker factory and the target device's search policy.
 * @throws TypeError for invalid labels or RangeError for invalid threshold data.
 */
export function createUiSearchSession(
    rows: readonly string[],
    options: UiSearchSessionOptions = {},
): UiSearchSession {
    validateThreshold(options.workerThreshold);
    const threshold = options.workerThreshold ?? measuredThreshold(options.measurements ?? []);
    const factory =
        threshold !== undefined && rows.length >= threshold ? options.createWorker : undefined;
    return new IndexedSearchSession(rows, factory);
}
