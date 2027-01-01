# Indexed search

Use the built-in filter when the options already belong to [Command](components/command.md)
or [Combobox](components/combobox.md). For a list owned by your application,
[create a search session](#reuse-a-dataset-across-requests) to reuse the index across
keystrokes and optionally move large searches to a worker.

Command and Combobox automatically reuse built-in substring matches while a query grows. After typing `del`, entering `delt` visits only the rows that matched `del`. Deleting characters, replacing the query or changing searchable data starts a fresh scan. The built-in filters still trim and lowercase the query. Command can match across keywords, while Combobox checks each field separately.

Use immutable option arrays and stable values for virtual rows. Changes to projected labels or keywords refresh the corresponding index when those fields participate in matching. Custom filters always run against the complete list. Command gives the callback its normalized query, including an empty query. Combobox skips filtering on a blank query and otherwise passes the original text.

## Reuse a dataset across requests

Run these commands from the Angular workspace root. Skip the first if the
[CLI is installed locally](installation-and-contracts.md#install-from-npm).
Skip `init` if you already have `iex-ui.config.json`, including after a one-off setup.

```sh
npm install --save-dev @iexexchanger/ui-cli
npm exec -- iex-ui init
```

Add the [search module](../packages/ui/utils/local-search.ts) and its
[optional worker](../packages/ui/utils/local-search.worker.ts) by registry name.
Command and Combobox work without this item.

```sh
npm exec -- iex-ui add local-search --save-base
npm install
```

Import the factory in your application. This example runs three queries on the
same list, changing the second label before the last query.

```ts
import { createUiSearchSession } from '@ui/utils/local-search';

/**
 * Show how narrowing a query and editing one label affect the matching positions.
 * @returns Three result sets in the order the queries ran.
 */
export async function checkSearch(): Promise<readonly (readonly number[])[]> {
    const search = createUiSearchSession(['Éclair', 'Tea', 'École']);
    try {
        const broad = await search.search('éc');
        const narrow = await search.search('écl');
        search.update(1, 'Éclair');
        const edited = await search.search('écla');
        return [broad, narrow, edited];
    } finally {
        search.dispose();
    }
}
```

Call `await checkSearch()` from an async test. Expect `[[0, 2], [0], [0, 1]]`.
The final result includes both copies of Éclair. Use each position to retrieve
the corresponding record from your application.

The session copies a dense array of strings. It normalizes labels with Unicode NFKC and lowercase conversion, and trims outer query whitespace. Each result is a frozen array of zero-based positions in source order. A blank query returns all positions. Duplicate labels keep their individual positions.

Equivalent queries return the same frozen result while it is the most recent match. This also avoids another worker message and a copy of the positions. Cached requests still respect cancellation before the next microtask.

Keep one session per list. An update preserves positions and invalidates the last subset only when the normalized label changes. Update the application's source data separately. Recreate the session when inserting, removing or reordering rows.

If the application already supplies matching rows to a virtual list, use `[shouldFilter]="false"` on Command or `[filter]="false"` on Combobox to avoid filtering twice.

## Choose a worker from measurements

Local search is the default and works during SSR. A worker requires a browser factory and either a positive `workerThreshold` or measured timings. Call the following factory in `afterNextRender`. The relative URL assumes the factory is in `src/search.ts` and the worker is in `src/ui/utils`. Adjust the path if you move either file.

```ts
import {
    createUiSearchSession,
    type UiSearchMeasurement,
    type UiSearchSession,
} from '@ui/utils/local-search';

/**
 * Create a session after browser rendering and keep it until the owning list is destroyed.
 */
export function createBrowserSearch(
    labels: readonly string[],
    measurements: readonly UiSearchMeasurement[],
): UiSearchSession {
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
