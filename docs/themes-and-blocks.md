# Themes and blocks

Run the commands below from the root of the iEX UI repository. Replace `../my-app` with the directory of your Angular application. You can browse themes immediately. [Initialize the application](installation-and-contracts.md) before applying a theme or installing blocks.

## Apply a theme

Choose from four presets, `indigo`, `teal`, `graphite`, and `violet`. Use `show` to inspect the light and dark palettes as JSON. Preview the changes with `--dry-run` before applying them.

```sh
pnpm run cli theme list
pnpm run cli theme show teal
pnpm run cli theme apply teal --cwd ../my-app --dry-run
pnpm run cli theme apply teal --cwd ../my-app
```

The `apply` command accepts a preset name or a file path. The `import` command accepts only a file. Both update the section between the theme markers in the stylesheet specified by `tailwind.css` in `iex-ui.config.json`. Styles outside that section stay intact.

If you edited the marked section by hand, review the differences first. Use `--force` only when you intend to overwrite that section or an existing export file.

## Share palettes

```sh
pnpm run cli theme export teal json themes/team.json --cwd ../my-app
pnpm run cli theme export themes/team.json css themes/team.css --cwd ../my-app
pnpm run cli theme export themes/team.json scss themes/team.scss --cwd ../my-app
pnpm run cli theme import themes/team.json --cwd ../my-app --dry-run
pnpm run cli theme import themes/team.json --cwd ../my-app
```

Paths are relative to `--cwd`. Without an output filename, `export` prints the result to the terminal. The default format is JSON. To save an export, choose a separate file with the extension for the requested format.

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

A block combines several iEX UI controls in a ready-to-use Angular component. Inspect a block with `view`, then install one or more blocks in a single command.

```sh
pnpm run cli blocks list --json
pnpm run cli blocks view search-toolbar
pnpm run cli blocks add search-toolbar empty-state --cwd ../my-app --dry-run
pnpm run cli blocks add search-toolbar empty-state --cwd ../my-app
```

| Block | Inputs, outputs, and behavior |
| --- | --- |
| `search-toolbar` | Binds the search text with `[(query)]` and emits `(requested)` on Enter or clear. |
| `empty-state` | Shows a heading, description, and button that emits `(action)`. |
| `summary-card` | Requires `heading` and `value` and accepts an optional `note`. |
| `settings-panel` | Uses a native form with field validation, a `(saved)` event, and reset. |
| `documents-table` | Accepts `{ id, name, pages }` records through `[rows]` and binds `[(query)]` and `[(selected)]`. |
| `tree-explorer` | Displays `[nodes]`, binds `[(expanded)]` and `[(selected)]`, and emits `(opened)`. |

The CLI writes files to `<aliases.components>/blocks/`, which defaults to `src/ui/components/blocks/`. If `package.json` changed, install the new dependencies with your application’s package manager. Add `SearchToolbarComponent` and `EmptyStateComponent` from the blocks directory to your page’s `imports`, then connect them to your search logic.

```html
<iex-search-toolbar [(query)]="query" (requested)="search($event)" />
@if (results().length === 0) {
    <iex-empty-state (action)="clearSearch()" />
}
```

The CLI tracks block dependencies in `iex-ui.lock.json` and includes them in `status`, `diff`, and `update`. Your application owns the block itself. Running `blocks add` again skips identical files. If you edited a block, the CLI stops unless you explicitly allow replacement with `--force`.
