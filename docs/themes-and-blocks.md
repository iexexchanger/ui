# Themes and blocks

[Apply a preset](#apply-a-theme) to change the palette, [adjust density](#adjust-control-density) for a group of controls or [install a block](#install-blocks) for a common workflow. To combine a profile and blocks in one plan, [export a recipe](recipes.md).

Run the examples in the Angular workspace where you [installed the CLI](installation-and-contracts.md#install-from-npm). You can browse themes immediately. Before applying a theme or adding blocks, initialize the project once with `pnpm exec iex-ui init` and run `pnpm install`. With npm, use `npm exec -- iex-ui` and `npm install`.

## Apply a theme

Choose from four presets, `indigo`, `teal`, `graphite`, and `violet`. Use `show` to inspect the light and dark palettes as JSON. Preview the changes with `--dry-run` before applying them.

```sh
pnpm exec iex-ui theme list
pnpm exec iex-ui theme show teal
pnpm exec iex-ui theme apply teal --dry-run
pnpm exec iex-ui theme apply teal
```

The `apply` command accepts a preset name or a file path. The `import` command accepts only a file. Both update the section between the theme markers in the stylesheet specified by `tailwind.css` in `iex-ui.config.json`. Styles outside that section stay intact.

If you edited the marked section by hand, review the differences first. Use `--force` only when you intend to overwrite that section or an existing export file.

## Share palettes

Save the Teal preset as JSON, export it to CSS and SCSS, then preview the JSON import in your application.

```sh
pnpm exec iex-ui theme export teal json themes/team.json
pnpm exec iex-ui theme export themes/team.json css themes/team.css
pnpm exec iex-ui theme export themes/team.json scss themes/team.scss
pnpm exec iex-ui theme import themes/team.json --dry-run
pnpm exec iex-ui theme import themes/team.json
```

Paths are relative to the current directory unless you specify a different directory with `--cwd`. Without an output filename, `export` prints the result to the terminal. The default format is JSON. To save an export, choose a separate file with the extension for the requested format.

The theme editor and CLI accept both [portable design profiles](portable-themes.md) and the [original palette schema](../packages/schema/src/theme.ts). Use a version 2 profile to keep typography, chart colors, aliases, motion, density and editor settings. A version 1 JSON theme defines two palettes, `light` and `dark`. Each version 1 palette must contain exactly 13 keys.

| Tokens | Accepted values |
| --- | --- |
| `--primary`, `--primary-foreground`, `--foreground`, `--background`, `--card`, `--card-foreground` | Hex color in `#RRGGBB` format |
| `--muted-foreground`, `--border`, `--input`, `--input-background`, `--ring` | Hex color in `#RRGGBB` format |
| `--radius` | `0rem` to `4rem` |
| `--input-control-height` | `1.5rem` to `5rem` |

JSON is the simplest format to edit by hand. For CSS imports, put the `:root` rule first and the `.dark` rule second. For SCSS, preserve the variable declarations and bindings that `export` generates. The importer never evaluates arbitrary Sass expressions.

## Adjust control density

The [base tokens](../packages/ui/styles/tokens.json) define separate height scales for buttons and inputs. Set `data-ui-density` on a container to apply a scale to its entire subtree. Use `size` to choose a height within that scale.

```html
<section data-ui-density="compact">
    <button uiButton size="sm">Filters</button>
    <button uiButton>Apply</button>
</section>
```

| Density | Buttons, `sm` to `lg` | Inputs, `xs` to `xl` |
| --- | --- | --- |
| `compact` | 24, 28, 32 | 24, 28, 36, 40, 48 |
| Default | 28, 32, 36 | 28, 32, 40, 48, 56 |
| `comfortable` | 40, 44, 48 | 32, 40, 44, 48, 56 |

The table shows pixels at `1rem = 16px`. To adjust heights locally, override `--control-height` and `--input-control-height`. For other sizes, append the size suffix, as in `--control-height-sm`.

Use a [task profile](design-profiles.md) to coordinate spacing, control rows, and text roles in a complete view. The [design showcase](../apps/app/src/app/demo/design-showcase.component.html) keeps the same form and records mounted while you compare profiles and brands.

## Install blocks

A block combines several iEX UI controls in an editable Angular component. Inspect the search toolbar, then preview it alongside an empty state before installing both.

```sh
pnpm exec iex-ui blocks list --json
pnpm exec iex-ui blocks view search-toolbar
pnpm exec iex-ui blocks add search-toolbar empty-state --dry-run
pnpm exec iex-ui blocks add search-toolbar empty-state
pnpm install
```

### Choose a block

| Block | Inputs, outputs, and behavior |
| --- | --- |
| `search-toolbar` | Binds the search text with `[(query)]` and emits `(requested)` on Enter or clear. |
| `empty-state` | Shows a heading, description, and button that emits `(action)`. |
| `summary-card` | Requires `heading` and `value` and accepts an optional `note`. |
| `settings-panel` | Uses a native form with field validation, a `(saved)` event, and reset. |
| `documents-table` | Accepts `{ id, name, pages }` records through `[rows]` and binds `[(query)]` and `[(selected)]`. |
| `tree-explorer` | Displays `[nodes]`, binds `[(expanded)]` and `[(selected)]`, and emits `(opened)`. |
| `records-workspace` | Filters and sorts `[rows]`, retains `[(query)]` when a details drawer opens and emits `(retry)` on request. |
| `amount-form` | Edits `[(draft)]` and `[(unit)]` together. Emits `(submitted)` with an exact decimal string and a valid unit. |
| `account-settings` | Edits `[(displayName)]` in a dialog with discard confirmation and optional asynchronous `[persist]`. |
| `verification-code` | Emits a six-digit string through `(submitted)`. Use `[canResend]` and `(resendRequested)` to control replacement codes. |
| `member-invite` | Lets the user choose one of the supplied `[roles]` and emits `(invited)` with an email address and role. |
| `file-import` | Reviews one nonempty CSV file selected by dialog, drop or paste. Emits the browser `File` through `(confirmed)`. |
| `notification-preferences` | Displays switches for `[channels]` and binds selected labels through `[(enabled)]`. Muting preserves hidden channels. |
| `activity-feed` | Displays `[entries]` and emits `(requested)` for a next page or a retry. Keep previously loaded entries during requests. |
| `date-range-filter` | Emits an inclusive `{ start, end }` date interval through `(applied)`. Clearing the filter emits `null`. |

### Connect the toolbar and empty state

The CLI writes files to `<aliases.components>/blocks/`, which defaults to `src/ui/components/blocks/`. If `package.json` changed, the last command installs the new dependencies. Add `SearchToolbarComponent` and `EmptyStateComponent` from that directory to your page’s `imports`, then connect them to your search logic.

```html
<iex-search-toolbar [(query)]="query" (requested)="search($event)" />
@if (results().length === 0) {
    <iex-empty-state (action)="clearSearch()" />
}
```

The CLI tracks block dependencies in `iex-ui.lock.json` and includes them in `status`, `diff`, and `update`. Your application owns the block itself. Running `blocks add` again skips identical files. If you edited a block, the CLI stops unless you explicitly allow replacement with `--force`.

## Try three workflows

Preview a records table, an amount form and an account editor. Check the destination paths before installing them together.

```sh
pnpm exec iex-ui blocks add records-workspace amount-form account-settings --dry-run
pnpm exec iex-ui blocks add records-workspace amount-form account-settings
pnpm install
```

Add `RecordsWorkspaceComponent`, `AmountFormComponent` and `AccountSettingsComponent` from your installed `blocks` directory to the page's Angular imports. Use a writable signal for `displayName`. The [standalone consumer](../tests/blocks/consumer.ts) demonstrates the bindings for every block.

```html
<iex-records-workspace [rows]="records" />
<iex-amount-form [units]="['g', 'kg']" unit="g" (submitted)="review($event)" />
<iex-account-settings [(displayName)]="displayName" [persist]="saveDisplayName" />
```

- **Records.** Supply a stable `id`, `title`, `status` and `details` for each row. A title opens its drawer and closing it restores keyboard focus. To paginate on the server, bind `[total]`, handle `(queryChange)` and return only the matching page. Set `[loading]` during the request and bind `[problem]` and `(retry)` for recovery. The host cancels obsolete requests.
- **Amount.** Enter `001.`, change units and finish the value. A valid submission such as `001.250` produces `{ amount: '1.250', unit: 'kg' }`. Configure `[minimum]`, `[maximum]` and `[scale]` to match the host's rules. No conversion is performed. Set `[pending]` during submission and provide a `[problem]` message for a retry.
- **Account.** Pass a function with the signature `(name: string, signal: AbortSignal) => boolean | Promise<boolean>`. Return true after persistence succeeds. A rejection preserves the draft for another attempt. Discarding the edit or destroying the block aborts the request. Without a callback, changes stay local to the bound model.

The host owns verification, user permissions, file validation, persistence and network requests. Each block runs without a product API.

### Verify changes to block templates

[Contributors](../CONTRIBUTING.md) can run `pnpm run blocks:verify` from the repository root to install every template in an isolated Angular project, compile the production build and exercise the workflows in Chromium at 1280 px and 320 px. The narrow run also uses the dark palette and right-to-left text direction.
