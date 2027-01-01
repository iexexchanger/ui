# Indexed search

Command and Combobox automatically reuse built-in substring matches while a query grows. After typing `del`, entering `delt` visits only the rows that matched `del`. Deleting characters, replacing the query or changing searchable data starts a fresh scan. The built-in filters still trim and lowercase the query. Command can match across keywords, while Combobox checks each field separately.

Use immutable option arrays and stable values for virtual rows. Changes to projected labels or keywords refresh the corresponding index when those fields participate in matching. Custom filters always run against the complete list. Command gives the callback its normalized query, including an empty query. Combobox skips filtering on a blank query and otherwise passes the original text.

## Reuse a dataset across requests

For application-owned searches, run `pnpm exec iex-ui add local-search` in your [initialized Angular workspace](installation-and-contracts.md#install-from-npm). The CLI copies the [search module](../packages/ui/utils/local-search.ts) and its [optional worker](../packages/ui/utils/local-search.worker.ts). Command and Combobox do not require this item.

```ts
import { createUiSearchSession } from '@ui/utils/local-search';

const search = createUiSearchSession(['Éclair', 'Tea', 'École']);
try {
    const broad = await search.search('éc'); // [0, 2]
    const narrow = await search.search('écl'); // [0]
    search.update(1, 'Éclair');
    const edited = await search.search('écla'); // [0, 1]
} finally {
    search.dispose();
}
```

The session copies a dense array of strings. It normalizes labels with Unicode NFKC and lowercase conversion, and trims outer query whitespace. Each result is a frozen array of zero-based positions in source order. A blank query returns all positions. Duplicate labels keep their individual positions.

Equivalent queries return the same frozen result while it is the most recent match. This also avoids another worker message and a copy of the positions. Cached requests still respect cancellation before the next microtask.

Keep one session per list. An update preserves positions and invalidates the last subset only when the normalized label changes. Update the application's source data separately. Recreate the session when inserting, removing or reordering rows.

If the application already supplies matching rows to a virtual list, use `[shouldFilter]="false"` on Command or `[filter]="false"` on Combobox to avoid filtering twice.

## Choose a worker from measurements

Local search is the default and works during SSR. A worker requires a browser factory and either a positive `workerThreshold` or measured timings. Resolve the worker path relative to the module that creates it. Supply the factory only in the browser.

```ts
import { createUiSearchSession, type UiSearchMeasurement } from '@ui/utils/local-search';

/**
 * Create a session after browser rendering and keep it until the owning list is destroyed.
 */
function createBrowserSearch(
    labels: readonly string[],
    measurements: readonly UiSearchMeasurement[],
) {
    return createUiSearchSession(labels, {
        measurements,
        createWorker: () =>
            new Worker(new URL('./ui/utils/local-search.worker', import.meta.url), {
                type: 'module',
            }),
    });
}
```

Collect medians on representative devices for each list size. Include transfers and result validation in total worker latency. Measure initial startup separately from repeated queries. The [performance guide](performance.md) shows the measurement format for isolated requests. Recheck the crossover for your session workload.

| Field          | Meaning                                                     |
| -------------- | ----------------------------------------------------------- |
| `size`         | Positive row count, strictly increasing across samples      |
| `localMs`      | Local elapsed time in milliseconds                          |
| `workerMs`     | Total elapsed time in milliseconds with a worker            |
| `workerMainMs` | Time spent on the main thread in milliseconds with a worker |

The first size where both worker times beat the local time at that size and every larger sample becomes the threshold. Ties count as losses. With no sustained improvement, the session stays local. An explicit `workerThreshold` takes precedence over samples. Read `search.strategy` to inspect the choice.

A worker starts on the first search. It receives one snapshot, then individual queries and edits. A failed worker rejects its active request. The next search creates a replacement from the latest snapshot. Use `searchLocalRows` for isolated requests whose worker should terminate after each query.

## Cancellation and cleanup

Calling `search.search(query, signal)` replaces any pending query. Superseded requests, changed labels, `search.cancel()` and `search.dispose()` reject pending work with an `AbortError`. An external abort forwards the supplied signal's reason. Handle cancellations in the caller and keep other errors visible. Check that the view still owns the query before displaying an already resolved result.

Large scans yield between batches. Cancelling releases pending work and preserves the last complete index for reuse. In Angular, register `destroyRef.onDestroy(() => search.dispose())` with the owning view. Disposal also clears cached matches, detaches listeners and terminates the worker. Repeated disposal is safe. Start a new session before searching again.
