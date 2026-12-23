import { buttonVariants } from '../../packages/ui/components/button/button.variants';
import { searchLocalRows } from '../../packages/ui/utils/local-search';
import { createVirtualEntries } from '../../packages/ui/utils/virtual-list';

/**
 * Dedicated Chromium context with precise heap accounting and explicit collection enabled.
 * Heap samples describe this window, excluding dedicated workers and other browser processes.
 */
function usedBytes(collect = false): number {
    if (collect) {
        const gc: unknown = Reflect.get(window, 'gc');
        if (typeof gc !== 'function') throw new Error('Missing explicit collection support.');
        gc();
    }
    const bytes: unknown = Reflect.get(performance, 'memory')?.usedJSHeapSize;
    if (typeof bytes !== 'number') throw new Error('Missing JS heap size.');
    return bytes;
}

/**
 * Keep both the computed value and caller precedence observable after 100,000 bindings. Simulate
 * repeated table actions changing from an outline to the default button and back.
 * @param precompute Compute the two known combinations once in the caller.
 * @param override Add conflicting caller utilities that must always win.
 */
function profileClasses(precompute: boolean, override: boolean): number {
    const variants = [
        { variant: 'default', className: override ? 'h-2 h-8' : '' },
        { variant: 'outline', className: override ? 'h-3 h-12' : '' },
    ] as const;
    const element = document.createElement('button');
    const start = performance.now();
    const classes = precompute ? variants.map(buttonVariants) : null;
    for (let row = 0; row < 100_000; row++) {
        const index = row % 2;
        element.className = classes ? classes[index] : buttonVariants(variants[index]);
        if (
            override &&
            row < 2 &&
            (!element.classList.contains(index ? 'h-12' : 'h-8') ||
                element.classList.contains(index ? 'h-3' : 'h-2'))
        ) {
            throw new Error('Button overrides did not follow the live class binding.');
        }
    }
    return performance.now() - start;
}

/**
 * Reproduce the original eager implementation for the same immutable keys and uniqueness check.
 * @param keys Stable slugs in display order.
 * @returns Rows retaining both the option and its fully expanded identifier.
 */
function eagerEntries(keys: readonly string[]): readonly { id: string }[] {
    const seen = new Set<string>();
    return keys.map((option) => {
        if (seen.has(option)) throw new Error('Duplicate fixture key.');
        seen.add(option);
        const units = [];
        for (let index = 0; index < option.length; index++) {
            units.push(option.charCodeAt(index).toString(16));
        }
        return { option, groupId: null, id: 'rows-virtual-' + units.join('-') };
    });
}

/**
 * Measure the first window and then force every ID to be consumed as a navigation key. Heap
 * samples are taken after creation and during full traversal, excluding the input keys.
 * @param keys The same source values for both algorithms.
 * @param eager Whether to run the previous eager implementation.
 */
function profileEntries(keys: readonly string[], eager: boolean): EntryMeasurement {
    const before = usedBytes(true);
    const start = performance.now();
    const entries = eager ? eagerEntries(keys) : createVirtualEntries(keys, 'rows');
    const firstWindow = entries.slice(0, 20).map((entry) => entry.id);
    const firstWindowMs = performance.now() - start;
    let peak = usedBytes();
    const ids = new Set<string>();
    for (const entry of entries) {
        ids.add(entry.id);
        if (ids.size % 1000 === 0) peak = Math.max(peak, usedBytes());
    }
    if (!ids.has(firstWindow[0]) || ids.size !== keys.length) {
        throw new Error('Virtual row identity was lost.');
    }
    return {
        firstWindowMs,
        allIdsMs: performance.now() - start,
        sampledPeakBytes: Math.max(peak, usedBytes()) - before,
        firstIdLength: firstWindow[0].length,
    };
}

/**
 * Create a fresh entry point for every query, including startup and message transfer costs.
 */
function createWorker(): Worker {
    return new Worker(new URL('../../packages/ui/utils/local-search.worker.ts', import.meta.url), {
        type: 'module',
    });
}

/**
 * Time the initial post and result handling on the main thread separately from worker startup and
 * transport. Check all three completion paths against the same labels.
 * @param rows Stable input snapshot whose creation is excluded from each comparison.
 */
async function profileSearch(rows: readonly string[]): Promise<SearchMeasurement> {
    const beforeLocal = usedBytes(true);
    const startLocal = performance.now();
    const expected = await searchLocalRows(rows, 'sample-7');
    const localMs = performance.now() - startLocal;
    const localBytes = usedBytes() - beforeLocal;

    let responseStart = 0;
    const beforeWorker = usedBytes(true);
    const startWorker = performance.now();
    const result = searchLocalRows(rows, 'sample-7', {
        workerThreshold: 1,
        /**
         * Start the response timer before the library performs validation and cleanup.
         */
        createWorker(): Worker {
            const worker = createWorker();
            worker.addEventListener(
                'message',
                () => {
                    responseStart = performance.now();
                },
                { once: true },
            );
            return worker;
        },
    });
    const postMs = performance.now() - startWorker;
    const actual = await result;
    const end = performance.now();
    const workerMainBytes = usedBytes() - beforeWorker;
    if (actual.length !== expected.length || actual.some((index, i) => index !== expected[i])) {
        throw new Error('Worker search returned different positions.');
    }

    const controller = new AbortController();
    const startCancel = performance.now();
    const abandoned = searchLocalRows(rows, 'sample-7', {
        workerThreshold: 1,
        createWorker,
        signal: controller.signal,
    });
    controller.abort();
    try {
        await abandoned;
        throw new Error('The worker delivered an abandoned result.');
    } catch (error) {
        if (error !== controller.signal.reason) throw error;
    }
    return {
        size: rows.length,
        localMs,
        workerMs: end - startWorker,
        workerMainMs: postMs + end - responseStart,
        cancelMs: performance.now() - startCancel,
        localBytes,
        workerMainBytes,
    };
}

/**
 * Use an odd repeat count for representative measurements of small tasks.
 * @param samples Independent observations of the same workload.
 */
function median(samples: number[]): number {
    return samples.sort((left, right) => left - right)[Math.floor(samples.length / 2)];
}

/**
 * The aggregate of five runs guards against a single cold launch determining the crossover.
 * @param size Number of searchable labels.
 */
async function compareSearch(size: number): Promise<SearchMeasurement> {
    const rows = Array.from({ length: size }, (_, index) => 'Café sample-' + index + ' / ' + index);
    const runs = [];
    for (let run = 0; run < 5; run++) runs.push(await profileSearch(rows));
    return {
        size,
        localMs: median(runs.map((row) => row.localMs)),
        workerMs: median(runs.map((row) => row.workerMs)),
        workerMainMs: median(runs.map((row) => row.workerMainMs)),
        cancelMs: median(runs.map((row) => row.cancelMs)),
        localBytes: median(runs.map((row) => row.localBytes)),
        workerMainBytes: median(runs.map((row) => row.workerMainBytes)),
    };
}

/**
 * Run the heavy fixtures away from the production showcase. The worker and main bundle use the
 * same public utility so the comparison includes the real request and validation contracts.
 */
async function profile(): Promise<Profile> {
    const keys = Array.from({ length: 100_000 }, (_, index) => 'account-'.repeat(14) + index);
    const entries = { eager: profileEntries(keys, true), current: profileEntries(keys, false) };
    const classes = [];
    for (const override of [false, true]) {
        const liveMs = [];
        const precomputedMs = [];
        for (let run = 0; run < 5; run++) {
            liveMs.push(profileClasses(false, override));
            precomputedMs.push(profileClasses(true, override));
        }
        classes.push({ override, liveMs: median(liveMs), precomputedMs: median(precomputedMs) });
    }
    const search = [];
    for (const size of [1000, 10_000, 100_000]) search.push(await compareSearch(size));
    return { entries, classes, search };
}

/**
 * Captures both initial rendering and full identity traversal for the same rows.
 * Peak bytes exclude the input keys and are sampled between batches.
 */
interface EntryMeasurement {
    readonly firstWindowMs: number;
    readonly allIdsMs: number;
    readonly sampledPeakBytes: number;
    readonly firstIdLength: number;
}

/**
 * Compares one local query with a fresh worker including request transfer. Main-thread
 * memory excludes the worker heap. The cancellation measurement uses a separate query.
 */
interface SearchMeasurement {
    readonly size: number;
    readonly localMs: number;
    readonly workerMs: number;
    readonly workerMainMs: number;
    readonly cancelMs: number;
    readonly localBytes: number;
    readonly workerMainBytes: number;
}

/**
 * Describes the browser results read by the Node runner. Median search times stay
 * separate by dataset size so callers can estimate when a worker pays off.
 */
export interface Profile {
    readonly entries: { readonly eager: EntryMeasurement; readonly current: EntryMeasurement };
    readonly classes: readonly {
        readonly override: boolean;
        readonly liveMs: number;
        readonly precomputedMs: number;
    }[];
    readonly search: readonly SearchMeasurement[];
}

void profile()
    .then((result) => {
        document.body.textContent = JSON.stringify(result);
    })
    .catch((error: unknown) => {
        document.body.textContent = String(error);
        throw error;
    });
