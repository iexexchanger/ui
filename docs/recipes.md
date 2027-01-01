# Reproduce a Create design in an Angular application

Use a recipe to apply a design profile, selected components and optional blocks together.
For a palette alone, use `init --preset graphite` during setup or [import a theme](themes-and-blocks.md#apply-a-theme) later.

## Export a recipe

1. Open **Create → Create Project → Existing Project → Recipe**.
2. Choose the project layout and package manager. Match the application's icon and date settings. Expand **Optional blocks** to include templates.
3. Save `iex-recipe.json` in the application root.

Run the generated npm or pnpm commands from the application's parent directory. They enter the
application folder, install the [CLI from npm](installation-and-contracts.md#install-from-npm),
initialize the project and preview the recipe. If you already have a working configuration,
use the manual steps below and skip initialization.

The [starter ZIP](portable-themes.md) includes a recipe for Button and the complete profile.
A starter uses its own local font files, HTML direction and initial color scheme. When applying
the same recipe to an existing app, the app supplies its fonts and controls its document.
Use the `dark` class on the root element for dark mode.

## Preview and apply

Start in the application root with the CLI installed. With npm, replace `pnpm exec iex-ui`
with `npm exec -- iex-ui` and `pnpm install` with `npm install`.

### Initialize a new application

For a multi-app workspace, use `--template angular-workspace --project web`
and replace `web` with the actual project name.

```sh
pnpm exec iex-ui init --template angular-app --dry-run
pnpm exec iex-ui init --template angular-app
pnpm install
```

### Match the project settings

Check the two settings printed in the command preview. For example,
if you chose **No icons** and turned off **Natural language dates**, set `"icons": "none"`
and `"naturalDates": false` in the new project's `iex-ui.config.json`. For an existing app,
choose the matching settings in Create and download the recipe again.

### Review the proposed files

Review the component and dependency plan before applying it. The default operation is a preview.
In a workspace, pass the same `--project` to both commands. If more than one application is
available, both preview and apply require a selection. Only that application's TypeScript
configuration receives the import mappings.

```sh
pnpm exec iex-ui recipe iex-recipe.json --dry-run --json
pnpm exec iex-ui recipe iex-recipe.json --apply
pnpm install
```

**If the catalog revision differs**, the CLI stops before writing files, even when the
package versions match. Export the recipe again from a Create build that uses the same
catalog as your installed CLI. Keep the original recipe, compare the two files and preview
the new plan before applying it.

## What the recipe preserves

- The catalog name, version and SHA-256 revision bind the recipe to a source tree. A staged
  release may assign a different package version. The CLI restores the original version for
  the comparison and verifies the selected files, including dependencies, against the catalog.
- The selected component names and block hashes identify the source to install. Each block
  remains editable in the host project. The application supplies its routing and data.
- `icons` and `naturalDates` must agree with `iex-ui.config.json`. Defaults are `lucide` and `true`.
  Check the [icon guide](icons.md) before changing the settings of an installed application.
  The preview glyph style in Create is independent of the chosen icon packages.
- The portable version 2 profile preserves light and dark tokens, references, typography,
  density, motion and editor choices. The JSON report includes a digest of the profile file.
  The editable recipe contains no access credentials or share URL. Review it before applying it.

The installer commits the source changes, dependency declarations, lockfile, merge bases,
`iex-profile.json` and the marked stylesheet section together. A conflicting local profile,
modified theme section or block stops the apply operation. Save the local changes separately,
compare them with the recipe, and preview again. Dependency installation remains a separate
package-manager step. Keep the recipe and your package-manager lockfile with your app to
reproduce the result.
