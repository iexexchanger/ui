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
    readonly createWorker?: () => Pick<
        Worker,
        'postMessage' | 'terminate' | 'addEventListener' | 'removeEventListener'
    >;
}

/**
 * Matches user-visible text after compatibility normalization and lowercase conversion.
 * @param rows One immutable display string per record, in original order.
 * @param query Surrounding whitespace is ignored. A blank query matches the entire list.
 * @returns Original zero-based positions in ascending order, including duplicate labels.
 * @throws TypeError when a row is missing or its label is not a string.
 */
export function findLocalRows(rows: readonly string[], query: string): number[] {
    const key = query.normalize('NFKC').trim().toLowerCase();
    const result: number[] = [];
    for (let index = 0; index < rows.length; index++) {
        const label = rows[index];
        if (typeof label !== 'string') {
            throw new TypeError('Expected a text label at row ' + index + '.');
        }
        if (!key || label.normalize('NFKC').toLowerCase().includes(key)) {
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
    if (
        workerThreshold !== undefined &&
        (!Number.isSafeInteger(workerThreshold) || workerThreshold < 1)
    ) {
        throw new RangeError('Expected a positive integer worker threshold.');
    }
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
