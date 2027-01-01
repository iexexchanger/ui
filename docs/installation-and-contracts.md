# Install and update iEX UI

The CLI copies Angular component source files into your application and compares local changes with later versions of the library. Before installing, check that you have permission to use and modify the code in your project. See the [repository terms](../README.md#license) and [third-party notices](../THIRD_PARTY_NOTICES.md).

See [Providers & Configuration](providers.md) for provider imports, defaults and example profiles.

## Install from a team archive

If you received a [verified CLI archive](archive-verification.md), you can start in the Angular application without a library checkout. Use Node.js 24.15 or later in the 24.x line. Save the archive at a stable project-relative path and replace the sample filename below. Keep that file available wherever the application installs its dependencies.

```sh
pnpm add -D ./iex-ui.tgz
pnpm exec iex-ui info --json
pnpm exec iex-ui init --preset graphite --dry-run
pnpm exec iex-ui init --preset graphite
pnpm exec iex-ui add button dialog select --save-base --dry-run
pnpm exec iex-ui add button dialog select --save-base
pnpm install
```

For npm, use `npm install -D ./iex-ui.tgz`, run the installed binary with `npm exec -- iex-ui` and finish with `npm install`. The archive includes the catalog and component reference. In the examples below, replace `pnpm run cli` with the installed binary and omit `--cwd` when already in the target project.

Choose a palette with `init --preset` or omit it to preserve the existing theme. The preset and Angular setup share one transaction. A changed managed palette stops the operation for review. To reproduce a complete design profile and a set of blocks, [apply a Create recipe](recipes.md) after initialization.

The `--save-base` option preserves the publisher's original files for [reviewed updates](cli-upgrades.md#review-a-merge-and-undo-an-update). Keep the private cache and rollback journal out of version control. Store separate copies of the application lockfile and installation record with the application.

## Install your first components

Use Node.js 24.15.0 or later in the 24.x line and pnpm 12.21.0 for the iEX UI repository. Check that your application supports Angular `^22.2.6`, CDK `^22.2.2`, and TypeScript `~6.0.3`. See [package.json](../package.json) for the full version ranges.

The repository keeps `pnpm-lock.yaml` local. On a fresh checkout, generate it once with `--lockfile-only`, then install the resolved versions with `--frozen-lockfile`. Separate checkouts can resolve different versions within the ranges in `package.json`.

On an existing checkout, a local lockfile created before a change to the CLI requirements or workspace overrides can fail the frozen install. Refresh the local resolution with `pnpm install --lockfile-only --ignore-scripts`, review the changed versions and rerun `pnpm install --frozen-lockfile`. Run `pnpm audit --prod` for the installed CLI dependencies and `pnpm audit` to include the build and test tools. Workspace overrides apply only to this repository. The CLI does not copy them into your application.

Replace `../my-app` with the directory containing your application’s `angular.json` and `package.json`. Run all `pnpm run cli` commands from the root of the iEX UI repository. Use `--dry-run` to review the proposed changes before writing files.

```sh
git clone --branch 2.x https://github.com/iexexchanger/ui.git
cd ui
pnpm install --lockfile-only --ignore-scripts
pnpm install --frozen-lockfile
pnpm run cli init --cwd ../my-app --dry-run
pnpm run cli init --cwd ../my-app
pnpm run cli add button dialog select --cwd ../my-app --dry-run
pnpm run cli add button dialog select --cwd ../my-app
```

The CLI adds missing dependencies to `package.json`. In your application directory, run your usual install command (`npm install`, `pnpm install`, `yarn install`, or `bun install`) to install the packages and update your lockfile.

If pnpm stops with `ERR_PNPM_IGNORED_BUILDS`, run `pnpm ignored-builds` in the application workspace. Review the listed packages, use [`pnpm approve-builds`](https://pnpm.io/cli/approve-builds) for the build scripts you trust, then run `pnpm install --frozen-lockfile` with the updated lockfile. The CLI leaves these permissions to the application.

Import each component from its own entry point. To make a [Button](components/button.md) submit its parent form, set `type="submit"`.

```ts
import { Component } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';

/**
 * Submits the enclosing form. The component that owns the form
 * validates its fields and handles the save.
 */
@Component({
    selector: 'app-save',
    imports: [UiButtonComponent],
    template: '<button uiButton type="submit">Save</button>',
})
export class SaveComponent {}
```

For SSR, [configure event replay and i18n hydration](angular-configuration.md#preserve-form-edits-during-hydration) in the application’s shared providers. This keeps edits made before Angular starts, including in blocks with translated text. The CLI does not edit your bootstrap configuration.

Build your application in production mode and try a direct page load. If the built Angular Node SSR server rejects the local hostname, set `NG_ALLOWED_HOSTS=127.0.0.1,localhost` for that local process. Use the [hostnames configured for your deployment](https://angular.dev/best-practices/security) in production.

For automatic compact layouts, install Drawer and register [`provideUi()`](adaptive-controls.md#install-and-enable) once in the application or a route. Existing form bindings work in both anchored and modal presentations. Add the component families that your templates actually use.

```sh
pnpm run cli add drawer select app-shell master-detail form data-table --cwd ../my-app --dry-run
pnpm run cli add drawer select app-shell master-detail form data-table --cwd ../my-app
```

[Mobile host integration](mobile-host.md) is a separate `mobile-host` registry item. Applications supply their own bridge and any platform plugins they use. Review the [responsive layout options](angular-configuration.md#scope-layout-and-touch-settings) before customizing individual controls.

## Choose optional dependencies

Set `icons` and `naturalDates` in `iex-ui.config.json` before adding components. Lucide is the default. Use `"icons": "none"` for built-in control indicators or `"icons": "fontawesome"` to replace them with your own definitions. The [icon guide](icons.md) covers all four modes.

Set `"naturalDates": false` to install Date Picker without the natural language parser or `chrono-node`. Keep the default for `parseNaturalDate`. Numeric input and calendar navigation work in either mode.

When changing an existing application, remove references to features you are disabling from your own code and review the full installation.

```sh
pnpm run cli update --cwd ../my-app --dry-run
pnpm run cli update --cwd ../my-app --backup
```

On opt-out the CLI replaces a previously managed, unmodified parser with an empty TypeScript module. This keeps broad TypeScript include patterns from resolving the disabled package. Local edits produce a conflict. The CLI preserves package declarations. After checking the remaining imports, remove unused dependencies with your package manager. To restore a feature, change the setting, run the update again and install any added dependencies.

## What `init` configures

The [application template](../templates/angular-app/iex-ui.config.json) places components in `src/ui/components` and global styles in `src/tailwind.css`. If `angular.json` lists multiple projects, specify the target with `--project`. For shared sources in `packages/ui` and styles in `apps/web/src/tailwind.css`, use the [workspace template](../templates/angular-workspace/iex-ui.config.json) by passing `--template angular-workspace` on the first run.

- `iex-ui.config.json` defines source and style paths. Editors can use the JSON Schema in `.iex-ui/config.schema.json`. Running `init` again respects existing settings. If `angular.json` is missing, the CLI writes only the configuration and schema. Run `init` again after creating the application.
- The CLI configures CDK Overlay and iEX UI styles, Tailwind CSS, PostCSS, and Angular localization. Use a single JSON file for PostCSS, either `.postcssrc.json` or `postcss.config.json`. If the CLI finds an executable PostCSS configuration, it stops before writing files.
- Set `tailwind.css` to a dedicated application stylesheet and `tailwind.cssVariables` to `true`. See [Themes and blocks](themes-and-blocks.md) for customization options.
- Configure `aliases.components`, `aliases.core`, `aliases.utils`, and `aliases.styles` independently of the import prefix. The CLI updates the selected build’s `tsconfig` and its variants. If tests use a separate configuration, check that it inherits the same paths.

## Choose an import prefix

The default is `@ui`, including projects that omit `importPrefix`. To use `@iexui`, change this top-level setting in the application's existing `iex-ui.config.json`. Keep the other settings.

```json
{
  "importPrefix": "@iexui"
}
```

Use a literal name such as `@iexui`, `@iex-ui`, `@team/ui` or `design/system`. Each segment starts with a letter, digit or underscore and can also contain hyphens. The first segment may start with `@`. Leave off the final slash and wildcard.

Run these commands from the iEX UI checkout to apply the setting and check which prefix the CLI reads.

```sh
pnpm run cli init --cwd ../my-app --dry-run
pnpm run cli init --cwd ../my-app
pnpm run cli info --cwd ../my-app
pnpm run cli add @iex-ui/button --cwd ../my-app
```

```ts
import { UiButtonComponent } from '@iexui/components/button';
```

The registry address stays `@iex-ui/button`. The CLI maps `@iexui/*` to `aliases.ui` and adds more specific paths for components, core, styles and utilities. This includes the bare `@iexui/utils` barrel. Integrations use the root mapping. Installed sources use relative imports, so the prefix does not move files or change their checksums.

With an explicit `importPrefix`, `add`, `blocks add` and `update` also apply missing paths. In a workspace with several applications, pass `--project web` to target the `web` build and its variants. Without a selection, installation leaves those builds untouched. An existing mapping to a different location stops the operation before any writes. Pick another prefix or reconcile that mapping first.

### Move existing imports

Existing paths remain available during migration. To move selected application files from `@ui` to the configured prefix, preview and apply the same command.

```sh
pnpm run cli codemod src/app/app.ts --from-prefix @ui --cwd ../my-app --dry-run
pnpm run cli codemod src/app/app.ts --from-prefix @ui --cwd ../my-app --apply
```

Replace the example file with one or more paths relative to the application. This mode changes only literal module references to files recorded in `iex-ui.lock.json`. It leaves templates, comments and other packages alone. Keep old mappings until all consumers have moved. To return to the default, set `importPrefix` to `@ui`, rerun `init` and pass the old prefix to `--from-prefix`.

## Choose components

```sh
pnpm run cli search "select"
pnpm run cli compare native-select select combobox
pnpm run cli explain select
pnpm run cli check-compatibility select --cwd ../my-app --json
pnpm run cli doctor --cwd ../my-app
```

Use `search` to find components by name or selector, `compare` to identify shared dependencies, and `explain` to inspect installed files and CSS variables. Both `doctor` and `check-compatibility` check declared version ranges. Build your application after installation to verify the result.

## Update without losing local changes

Track the installed sources, `iex-ui.config.json`, and `iex-ui.lock.json` in Git. The lockfile records the registry revision and checksums of installed files. In the iEX UI checkout, switch to the revision you want and run `pnpm install --frozen-lockfile` again before comparing versions.

```sh
pnpm run cli status --cwd ../my-app
pnpm run cli outdated --cwd ../my-app --json
pnpm run cli diff --cwd ../my-app
pnpm run cli update --cwd ../my-app --dry-run
pnpm run cli update --cwd ../my-app
```

See the [migration guide](migration.md) for retired files and replacement imports.

With no names, the CLI checks the entire recorded installation. To update one component family and its dependencies, pass its name after `update`. The `status` command lists every file. The `outdated` command skips identical files.

| Status | What happens on update |
| --- | --- |
| `create` | The CLI creates a new file. |
| `unchanged` | The local file already matches the proposed version. |
| `update` | Only the library changed. The CLI writes the new version. |
| `preserve-local` | Only the local file changed. The CLI keeps your edits. |
| `conflict` | Both versions changed, the local file was deleted, or a differing file has no recorded checksum. The CLI stops the entire update. |
| `removed-upstream` | The file or component left the registry. You decide whether to remove the local copy. |

The CLI writes source files, `package.json` changes, and the installation lockfile in one transaction. On a conflict, inspect `diff` and save your changes. Use `--force` only when you intend to replace conflicting files.

To start tracking files you copied manually, run `pnpm run cli migrate button --cwd ../my-app --dry-run`, then repeat the command without `--dry-run`. Migration records matching files in the installation lockfile. It does not support `--force`.

## Forms, focus, and accessibility

- In Signal Forms, `[formField]` supplies the field name. Omit a separate `[name]` binding. To keep names stable across server rendering and hydration, name the form, for example `form(data, schema, { name: 'profile' })`.
- [Form](components/form.md) uses `uiFormControl` to associate the label, description, and error state with the focusable element. Use `UI_FORM_CONTROL_BRIDGE` for composite fields with multiple focus targets. Increment `errorRevision` if the server returns the same error after the user dismisses it.
- In [Select](components/select.md), [Tabs](components/tabs.md), Toggle, and Toggle Group, an explicit model or form value takes precedence over the initial value. This includes `null` and `false`. [Number Field](components/number-field.md) keeps its model typed as `number | null` regardless of the display format.
- Put `uiTooltipTrigger` on the button that opens the [Tooltip](components/tooltip.md). With nested overlays, Escape closes the top layer. [Dialog](components/dialog.md) keeps the first result passed to `close(result)`. Even late subscribers receive that result through `afterClosed()`.

For more options, see the [registry](../registry/README.md), [named sources](registry-sources.md), and [UI SDK](ui-sdk.md) guides.
