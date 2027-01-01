# Reproduce a Create design in an Angular application

Open **Create → Create Project → Existing Project → Recipe**. Choose the project layout and
package manager. Expand **Optional blocks** to include application templates and match your
icon and date settings. Save `iex-recipe.json` in the application root. Run the generated
commands from the application's parent directory. They open the application folder, install
the [CLI from npm](installation-and-contracts.md#install-from-npm), initialize the project and
preview the recipe. Skip the installation step if you already use a matching CLI archive.

The [starter ZIP](portable-themes.md) includes a recipe for Button and the complete profile.
A starter uses its own local font files, HTML direction and initial color scheme. When applying
the same recipe to an existing app, the app supplies its fonts and controls its document.
Use the `dark` class on the root element for dark mode.

## Preview and apply

To run each step manually, start in the application root with the CLI installed. For npm,
replace `pnpm exec iex-ui` with `npm exec -- iex-ui` and finish with `npm install`.

In a new Angular project, initialize once. Skip this step if the project already has a working
iEX UI configuration. For an Angular workspace, use `--template angular-workspace --project web`
and replace `web` with the actual project name.

```sh
pnpm exec iex-ui init --template angular-app --dry-run
pnpm exec iex-ui init --template angular-app
```

After initialization, check the two settings printed in the command preview. For example,
if you chose **No icons** and turned off **Natural language dates**, set `"icons": "none"`
and `"naturalDates": false` in the new project's `iex-ui.config.json`. For an existing app,
choose the matching settings in Create and download the recipe again.

Review the component and dependency plan before applying it. The default operation is a preview.
In a workspace, pass the same `--project` to both commands. If more than one application is
available, both preview and apply require a selection. Only that application's TypeScript
configuration receives the import mappings.

```sh
pnpm exec iex-ui recipe iex-recipe.json --dry-run --json
pnpm exec iex-ui recipe iex-recipe.json --apply
pnpm install
```

The [checkout-based CLI](installation-and-contracts.md#install-your-first-components) also supports these commands. Replace
`pnpm exec iex-ui` with `pnpm run cli` from the checkout and add `--cwd ../my-app`. The recipe path
is relative to that application.

Use `init --preset graphite` for a built-in palette when you only need a starting color scheme.
To change an existing palette separately, use [theme import](themes-and-blocks.md).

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
