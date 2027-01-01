# Verify an iEX UI upgrade

Use the same source revision, browser binaries and operating system for each visual comparison. Run these commands from the checkout with Node.js 24 and the pnpm version in `package.json`. Keep screenshots, traces, local reports and assistive technology review notes outside the published source.

Run `pnpm run verify:all` for the full production suite, then `pnpm run docs:verify` for the documentation site. On a machine with enough memory, `UI_VERIFY_WORKERS=4 pnpm run verify:all` lets isolated consumer builds and functional tests of the verification app use up to four workers. Values from 1 to 4 are supported. Leave the variable unset for the usual defaults. Stages still run in order. Gallery and performance tests retain a single worker to keep other browsers from competing with timed scenarios.

The consumer matrix builds every registry item in three independent workspaces. The single application uses native ES2022 class fields, as in a new Angular project. The custom alias and multi-project layouts also check compatibility with applications that set `useDefineForClassFields` to `false`.

## Release verification

The release suite includes `pnpm run blocks:verify` for the installed blocks. Review the [standalone archive](archive-verification.md) separately against the precise candidate before [promoting it](releasing.md). Use the [external client comparison](audits/registry-client.md#compatibility-checks) for the pinned `pnpm run registry:verify-client --client <package@version>` check against the local static catalog.

Run `UI_VERIFY_WORKERS=4 pnpm run release:verify` to run the production suite and
the adaptive report, translation inventory, icon combinations, state examples, optional SDK,
documentation site, visual pilot and runtime budgets in order. Keep this checkout unchanged
until the command exits. A source change or a failed stage invalidates the report in
`dist/verification/release.json`. The report includes the commit, working tree status,
a content digest including new source files and the local lockfile, Node version and
screenshot mode. Each stage updates the report atomically. Check `pid`, `activeStage` and
`stages` to distinguish the current check from those that completed. A stopped process can
leave a `running` report after an abrupt shutdown. Only `passed` with the matching source
digest confirms a complete run. Publishing documentation alone gives no library release verdict.

`pnpm run i18n:check` rejects missing literal translation pairs, conflicting IDs and
mismatched placeholders. `pnpm run i18n:report` writes `dist/verification/messages.json`.
Test application-supplied dictionaries and runtime overrides in the consuming application.

The visual pilot also opens Dialog, Drawer, Sheet, Select, Combobox, Date Picker and Dynamic
Form in desktop and 320 px RTL layouts. Review the captures before accepting new baselines.
Keep separate device notes for the tested revision, hardware, OS, browser, assistive
technology and outcome. A successful automated run leaves these manual checks unverified.

## Adaptive layout and touch

Build the verification application and the showcase before checking the production bundles. Both suites write Playwright reports. Run them sequentially and reserve the report directories for this checkout.

```sh
pnpm run verification:build
pnpm run examples:build
E2E_FIXTURE_BUILD=production E2E_SHOWCASE_BUILD=production pnpm run adaptive:check
```

The combined check runs panel, workspace and touch scenarios followed by the Devices preview and catalog reflow checks. It writes `dist/verification/adaptive.json` with the run dates, project, test title and outcome. `pnpm run adaptive:report` reads the most recent fixture and showcase reports. Regenerate both if a different suite has replaced either report. Review skipped and flaky results separately.

| Command | Scope |
| --- | --- |
| `pnpm run adaptive:mobile` | Touch tests on the Pixel 7 Chromium and iPhone 13 WebKit profiles. |
| `pnpm run adaptive:tablet` | Tablet control tests on the iPad WebKit profile. |
| `pnpm run adaptive:touch` | Both phone profiles and the tablet profile. |
| `pnpm run ssr:verify` | Server HTML, hydration and early edits, including the mobile workspace. |
| `pnpm run docs:verify` | The production documentation site, navigation and generated content. |

Open **Devices** on a component page. Change width while a panel is open and confirm that the query and focus survive. Test a narrow container on a desktop as well as a phone viewport. Check 320 px with double text, reduced motion, dark mode, RTL, safe areas and keyboard space. On a real device verify keyboard dismissal, system Back, cutouts, native sharing, vibration and screen reader announcements. Browser profiles and [host doubles](../packages/ui/integrations/mobile-host/mobile-host.spec.ts) cover only part of that behavior.

## Pilot acceptance

Run `pnpm run quality:pilot`. The [Playwright project](../tests/quality/playwright.config.ts) starts a client-only development server on port 4289, checks the component reference and runs 48 [workspace cases](../tests/quality/pilot.e2e.ts) in Chromium. It records an image and a JSON attachment with focus, selected record, edited value and build revision. A dirty checkout is marked explicitly. Set `QUALITY_REVISION` to identify an exact build in a source archive.

| Variable          | Cases                                                              |
| ----------------- | ------------------------------------------------------------------ |
| Task              | Operator list and touch form                                       |
| Brand             | iEX UI and Custom                                                  |
| Layout            | 1440 px desktop, a 340 px column on the same desktop, 320 px phone |
| Reading direction | LTR and RTL                                                        |
| Palette           | Light and dark                                                     |

Open `pnpm exec playwright show-report dist/quality/report` to inspect failures, their traces and the linked test source. Check [workspace composition](../apps/app/src/app/demo/design-showcase.component.html) first for selection, layout and labeling. Reproduce a visual change in the isolated control before editing shared [component styles](../packages/ui/components). The suite pins the local Geist font, test data, clock, locale, browser timezone and motion preference. It also checks currency labels and horizontal overflow. After the interaction checks, captures of tall columns and phone layouts let the surrounding site header scroll with the page so it cannot cover the brand in the cropped image.

Create a platform-specific baseline on a reviewed revision. Then switch to the proposed change and run the comparison without updating images.

```sh
QUALITY_COMPARE=1 pnpm run quality:pilot --update-snapshots=all
QUALITY_COMPARE=1 pnpm run quality:pilot
```

Baselines live under `dist/quality/baselines`. Preserve that directory when switching builds. Missing baselines fail a comparison. The desktop suite also compares the field group and toolbar independently in both themes. For a targeted review, pass `--grep 'desktop-.*-ltr-iEX-UI'`. Inspect expected, actual and difference images before replacing any baseline. A first capture alone gives no regression evidence.

The [reference cases](../tests/quality/reference.e2e.ts) check for hydration diagnostics while Angular development warnings are enabled. Separately, `pnpm run docs:verify` exercises the [SSR navigation and event replay checks](../tests/docs/site.spec.ts) against the documentation build with JavaScript delayed.

## Forms

Open `/components/input` and choose **Example state**. The same fixture supplies Preview, Template and TypeScript. Choose the original example to return to the reference. Reset any source draft before changing fixtures. While the formatter loads, you can still switch an unedited example. Its pending result is discarded when the selected state changes. The [reference tests](../tests/quality/reference.e2e.ts) delay the formatter request to verify that the new example keeps its own code.

```sh
pnpm run cli:build
pnpm run registry:check
pnpm run quality:examples
pnpm exec vitest run packages/ui/components/form-compatibility.spec.ts
```

The [example verifier](../tools/verify-state-examples.mjs) uses a temporary Angular workspace and installs Input through the built CLI. It compares both source views and compiles loading, stale, empty, failed, readonly, disabled and long-content examples with the local Angular toolchain. Run the separate [consumer checks](../tools/verify-consumers.mjs) to test dependency resolution in each project layout.

The [form matrix](../packages/ui/components/form-compatibility.spec.ts) runs the same Password Input workflow through four public bindings. Each test name identifies the owner. The test runner reports a failure only for a binding it actually exercises.

| Family                           | Native          | Reactive CVA    | Template-driven CVA | Signal Forms    |
| -------------------------------- | --------------- | --------------- | ------------------- | --------------- |
| Password Input                   | Tested          | Tested          | Tested              | Tested          |
| Display-only parts such as Badge | Unsupported     | Unsupported     | Unsupported         | Unsupported     |
| Other form controls              | Unverified here | Unverified here | Unverified here     | Unverified here |

“Tested” means the contract is executable. See the result for the candidate revision before recording a pass. External writes must update the view without a change callback. IME input must commit once. Blur marks the control touched. Readonly values remain in FormData, disabled fields are omitted and reset restores the owner’s initial value. A direct CVA or Signal Forms declaration on a capability card describes the source interface only.

### Semantic helpers

Copy [ui-actions.ts](../tests/helpers/ui-actions.ts) into a Playwright test project as needed. The helpers depend only on Playwright types. The following checks work on `/components/data-table` and locate the dialog at page level so a portal can move freely.

```ts
import { expect, test } from '@playwright/test';
import { closePanel, formField, openPanel, tableRecord } from './ui-actions';

test('search returns focus and the payment filter selects one row', async ({ page }) => {
    await page.goto('/components/data-table');
    const trigger = page.getByRole('button', { name: 'Search documentation' });
    const dialog = await openPanel(page, trigger, 'Search documentation');
    await closePanel(page, dialog);
    await expect(trigger).toBeFocused();
    const preview = page.getByRole('region', { name: 'Interactive preview' });
    await formField(preview, 'Filter emails', 'searchbox').fill('jules');
    await expect(tableRecord(page, 'Payments', 'jules@example.com')).toHaveCount(1);
});
```

## Assistive technology review

Run the [keyboard cases](../tests/e2e/select-keyboard-audit.spec.ts) and [nested panel cases](../tests/e2e/overlay-boundaries.spec.ts) with the verification build. Use one release candidate and a clean tab at normal zoom for both manual passes. Compare the meaning and order of speech. Exact wording depends on reader verbosity and locale.

- **VoiceOver in Safari on macOS.** Enable keyboard navigation. Start VoiceOver with Command-F5. Use Control-Option-Right Arrow to inspect the heading and label. Interact with groups using Control-Option-Shift-Down Arrow as needed. Turn Quick Nav off for direct widget arrow keys. Use Tab and Shift-Tab to verify actual focus.
- **NVDA in Firefox on Windows.** Start NVDA, open Speech Viewer and use H to move to the relevant heading in browse mode. Tab to the widget. Use NVDA-Space to enter focus mode if the reader intercepts arrow keys. Return to browse mode to confirm that closed content is absent.

| Page and control                     | Actions                                                                                                          | Expected speech and focus                                                                                                        |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `/components/select`, Select a fruit | Open with Enter, move with arrows, choose Banana, reopen, press Escape                                           | Name, expanded state, active fruit and committed value. Escape returns to the trigger without changing the selection.            |
| `/components/combobox`, Framework    | Type a partial option name, move through filtered options, accept one, clear it and type a query with no matches | Editable name, active option, selected label and empty result. The reader never refers to an option that disappeared.            |
| `/components/dialog`, Open dialog    | Open, inspect the title and description, traverse both Tab boundaries and press Escape                           | Edit profile and its instructions are associated with the dialog. Focus stays inside until dismissal and returns to the trigger. |
| `/components/input`, Example state   | Choose Failed, then move to Workspace name. Repeat for Read only and Disabled                                    | The invalid field announces its description. The readonly field remains reachable. Tab skips the disabled control.               |

Record one row per reader and scenario in the candidate’s local review notes. Leave a scenario **Unverified** until someone runs it. Use **Blocked** for a documented environment problem. Record the observed phrase and focus destination for both **Pass** and **Fail**. Exclude personal data from examples and logs.

| Revision and date | OS and version | Browser and version | Reader and version | Scenario | Expected | Actual speech and focus | Result     | Issue or evidence |
| ----------------- | -------------- | ------------------- | ------------------ | -------- | -------- | ----------------------- | ---------- | ----------------- |
| —                 | —              | —                   | —                  | —        | —        | —                       | Unverified | —                 |

## Component lifecycle

Each component reference links to its source directory, public API, keyboard guide and migration notes. The iEX UI maintainers own the upstream family. Application teams own changes to their installed copy. The 2.x stability check compares public names and Angular bindings against [the API snapshot](../tests/contracts/ui-public-api.json). A matching signature alone cannot guarantee runtime behavior or CSS compatibility. The project lists no fixed retirement window for a family without an explicit release notice. Treat a missing limitation review as unknown.

1. Run `pnpm run api:diff` before changing the snapshot. Match the entry point and member with the [component contracts](component-contracts.json), then review the family’s [source](../packages/ui/components) and its change in the [changelog](../apps/app/src/app/demo/changelog/entries.ts).
2. Follow the [migration examples](migration.md) for the affected API. For example, a consumer of Combobox `[(values)]` switches to `[(value)]` with `multiple` and a string array. Test resetting the selection to `null` in the application.
3. Use the [CLI upgrade review](cli-upgrades.md) to check local edits. Rerun consumer, keyboard and form checks before accepting the upgrade. Keep any published migration window with the corresponding breaking-change entry.

The capability card reads public declarations and installation dependencies during documentation generation. A reported gzip delta is a historical isolated import measurement, in bytes relative to the benchmark shell at the named revision. Run `pnpm run performance:imports` before comparing a new revision.

## Consumer upgrade dashboard

Each application can provide one local JSON file for the same proposed upgrade. Use a nonpersonal project alias, the pinned hexadecimal source commit or registry revision from `iex-ui.lock.json`, the number of unresolved conflicts, unique deprecated public members, the signed difference in initial gzip bytes and unique names of failing checks. Measure both bundles with the same toolchain and build profile.

```json
{
    "app": "operator",
    "revision": "3fc7c3f",
    "conflicts": 2,
    "deprecated": ["UiComboboxComponent.values"],
    "bundleDelta": -420,
    "failedChecks": ["keyboard"]
}
```

Only pass these metadata files. Exclude source, user information, file paths and check logs. Identifiers start with an ASCII letter and accept letters, digits, dots, dashes and underscores up to 96 characters. Each file can be at most 64 KiB. Invalid fields, repeated aliases and malformed reports fail the whole operation.

```sh
pnpm --silent run quality:dashboard operator.json portal.json
pnpm --silent run quality:dashboard --json operator.json portal.json
```

The [dashboard](../tools/upgrade-dashboard.mjs) reads only the named files and prints Markdown or JSON locally. It sorts by failing check count, conflict count, deprecated API count and bundle growth, then by application alias. Review the top row with that application's maintainers. The command makes no network requests and does not modify consumers.
