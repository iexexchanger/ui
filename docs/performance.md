# Measure iEX UI performance

Run the checks with Node.js 24, the workspace pnpm version and the Chromium binary that matches the pinned Playwright release. Finish the reference export before building the showcase so component pages request the correct content hashes. Reports go to `dist/verification`. Use `--report path.json` for independent runs.

```sh
pnpm run performance:imports --exercise-controls
pnpm run docs:build
pnpm run examples:build
pnpm run performance:showcase
pnpm run performance:runtime
```

## Choose the smallest control that covers the behavior

The [import checks](../tools/verify-import-budgets.mjs) build each example in an isolated Angular application. These measurements use an empty app with 31,294 bytes of initial JavaScript. The table shows **additional gzip bytes** over that baseline, with each file compressed individually at level nine. CSS is a separate total. Shared modules count once per build. Run the checks again for your toolchain, theme and registry revision.

| Example                                | Initial JS added | Deferred JS | Total CSS |
| -------------------------------------- | ---------------: | ----------: | --------: |
| Native input with static classes       |              981 |           0 |     6,909 |
| Native button with static classes      |            1,448 |           0 |     5,625 |
| Contact form with both helpers         |            2,078 |           0 |     6,909 |
| Input directive                        |           14,228 |           0 |     6,909 |
| Button component                       |           16,757 |           0 |     5,625 |
| Clearable Text Input                   |           40,454 |           0 |     6,909 |
| Settings form                          |           38,891 |           0 |     7,462 |
| Searchable Data Table                  |           37,663 |           0 |     5,234 |
| Filter bar with Select and Date Picker |          121,315 |      45,384 |     9,608 |

For a contact form that only needs native validation, reset and submission, compute the static classes once in the component.

```ts
import { nativeButtonClasses } from '@ui/components/button';
import { nativeInputClasses } from '@ui/components/input';

readonly emailClasses = nativeInputClasses();
readonly actionClasses = nativeButtonClasses();
```

```html
<form>
    <label>
        Email
        <input name="email" type="email" required [attr.class]="emailClasses" />
    </label>
    <button type="reset" [attr.class]="actionClasses">Reset</button>
    <button type="submit" [attr.class]="actionClasses">Submit</button>
</form>
```

Use `[attr.class]` when that string owns the entire class attribute. Use `[class]` when Angular also manages other class bindings. The latter cost 2,873 bytes for the individual input and 3,335 bytes for the button in this run. Set the actual `disabled` attribute on native controls. The helpers provide styling only. Choose `uiInput` or `uiButton` to merge changing caller utilities and apply configured defaults. Choose `ui-text-input` for a managed clear action.

The `--exercise-controls` flag starts Chromium against the compiled contact form, resets a filled email, rejects empty submission and checks the submitted `FormData`. It also toggles two Angular buttons with conflicting height utilities. To repeat those three builds separately, run `pnpm run performance:imports --items contact-form --exercise-controls`.

## Repeated bindings and long keys

The [browser workloads](../tools/performance/workloads.ts) compare 100,000 successive button class assignments. Time covers class creation and assignment to a detached button. It excludes layout. With conflicting height utilities, the median of five runs was 83.6 ms for live resolution and 59.7 ms for two caller-owned presets. The corresponding builds added 12,537 and 12,529 gzip bytes. Without overrides, times were 24.3 and 22.8 ms. Keep presets local to views where the options are finite. Continue using the regular variant function when callers supply arbitrary utilities.

```ts
import { buttonVariants } from '@ui/components/button';

readonly rowStyles = [
    buttonVariants({ variant: 'default', className: 'h-2 h-8' }),
    buttonVariants({ variant: 'outline', className: 'h-3 h-12' }),
];
```

Bind `[class]="rowStyles[selected ? 1 : 0]"` on the native button. The last caller height wins in each state.

Command and Combobox index virtual options by source value and encode IDs on demand. The compact ASCII path handles common slugs and UUIDs. Keys containing the reserved `-virtual-` delimiter and other non-slug values use the full UTF-16 representation. This keeps custom list IDs distinct even when a key contains part of another list’s identifier. Use unique, immutable values as keys and treat the generated HTML IDs as opaque. On 100,000 keys longer than 110 characters, creating the first 20 IDs took 9.4 ms versus 237.6 ms for eager encoding. Materializing every ID took 52.8 ms versus 298.4 ms including creation. The largest sampled JS heap increases were 49.4 MB and 119.6 MB respectively. The input array is excluded. The samples can miss transient allocations between measurements.

Nested panels scheduled together share one viewport snapshot per window. The first live callback reads the viewport and releases the batch so a later frame with the same rounded timestamp sees fresh dimensions. Anchor coordinates are still measured for each panel after a parent moves. The [overlay test](../packages/ui/core/overlay/anchored-overlay.spec.ts) checks a resize and scroll with three active panels and one closing sibling. It counts viewport width reads and checks focus, cancellation and available widths.

## Load optional work on demand

- Set `"naturalDates": false` in `iex-ui.config.json` before adding Date Picker to omit the parser and `chrono-node`. Numeric input and calendar navigation remain available. With natural dates enabled, bind `[parser]` to `parseNaturalDate` to request a single dictionary on the first text parse. See [Date Picker](../packages/ui/components/date-picker/README.md).
- Add `@iex-ui/local-search` to install the [search utility](../packages/ui/utils/local-search.ts) and worker. The default path searches on the calling thread. It returns matching row positions in source order. A blank query returns all positions. Supply a dense array of strings. A missing label rejects the search even for a blank query. Pass a positive `workerThreshold` and a factory for a dedicated worker only after measuring the crossover for representative labels.

|    Rows | Local ms | Worker total ms | Worker main thread ms | Start and cancel ms | Local heap bytes | Worker path main heap bytes |
| ------: | -------: | --------------: | --------------------: | ------------------: | ---------------: | --------------------------: |
|   1,000 |      0.2 |            12.1 |                   0.2 |                 0.2 |           37,204 |                       9,829 |
|  10,000 |      1.0 |             9.2 |                   0.5 |                 0.3 |          374,324 |                      30,009 |
| 100,000 |      8.8 |            20.1 |                   2.2 |                 2.0 |        4,154,868 |                     269,437 |

These are five-run medians for normalized substring search. Worker totals include startup, serialization and response validation. The main-thread figure covers scheduling and result handling. Heap differences cover only the window's JS heap. They exclude the worker isolate. A `null` crossover in the report means none of the tested sizes won on both elapsed time and main-thread work at that size and all larger sizes. That was the result here.

When a local profile does show a crossover, pass the measured value and a browser-only factory. Resolve the relative path from the host module to the installed worker.

```ts
import { searchLocalRows } from '@ui/utils/local-search';

const positions = await searchLocalRows(labels, query, {
    signal: controller.signal,
    workerThreshold: measuredRowCount,
    createWorker: () =>
        new Worker(new URL('./ui/utils/local-search.worker', import.meta.url), { type: 'module' }),
});
```

Abort the previous controller when a query changes or the view closes. Each worker terminates on success, failure or cancellation. Check the signal again before displaying results. A synchronous scan can only observe cancellation before it starts. Omit the factory during SSR.

## Browser checks

The [showcase budgets](../tools/verify-showcase-budgets.mjs) load eight routes at 1280 × 840 and 390 × 844. They count actual requests, initial JS, CSS, DOM nodes, overflow and duplicate IDs. Create, Typeset, Button and Data Table have additional font and example checks. A component guide fails if it requests an unrelated preview, gallery example or design editor. Use `--browser-dir path/to/browser` with the matching `browser-stats.json` in the parent directory.

The [runtime checks](../tools/verify-runtime-budgets.mjs) use five fresh browser contexts and then 100 cycles in one tab at 1280 × 840 with CPU throttling set to 1×. Timing starts at the trusted keyboard or input event. It ends on the first animation frame where the focused option is ready for paint. This measures browser interaction inside the application and excludes a network round trip to a deployment.

| Operation                | Cold median ms | Cold p95 ms | Warm median ms | Warm p95 ms |
| ------------------------ | -------------: | ----------: | -------------: | ----------: |
| Open the command palette |           78.8 |        84.4 |           66.5 |        83.6 |
| Move to the next result  |           43.9 |       106.0 |           44.0 |        58.7 |
| Filter to Combobox       |            9.0 |        24.9 |           20.3 |        24.1 |

This sample used Chromium 156.0.8078.4. With five cold starts the nearest-rank p95 equals the slowest observation. Compare repeated runs on the same runner before setting a hard latency budget. Warm p95 above 150 ms for opening or 100 ms for movement and filtering produces a warning.

The session alternates navigation with abandoned queries, interrupts exit motion and toggles the theme every cycle. Every 20 cycles the runner waits for outstanding application timeouts and intervals to clear, checks for orphaned portals and scroll locks, then collects garbage and samples the JS heap. Panels, timers and locks are hard failures. Retained heap grew from 12.28 MB at cycle 40 to 12.73 MB at cycle 100 in this run. Growth above 10% over that interval produces a warning. Inspect the series across runs before drawing conclusions about long-term retention.
