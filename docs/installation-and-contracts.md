# Install iEX UI in Angular

Start in the directory containing `angular.json` and `package.json`. Choose **one** of the two workflows below. Both copy editable Angular source into your project.

| I want to… | Start here |
| --- | --- |
| Try a component with the current CLI | [Run once](#install-your-first-components) |
| Use the same catalog in a team or connect an assistant | [Install the CLI](#install-from-npm) |
| Import a component into Angular | [Use Button](#use-the-installed-components) |
| Add an editor, SDK adapter or native bridge | [Plugins and integrations](#plugins-and-integrations) |
| Review an existing installation | [Update safely](#update-without-losing-local-changes) |

## Choose a package

- **`@iexexchanger/ui-cli`** includes the component catalog, examples, validators and [local MCP server](assistant.md). Install only the component families you use.
- **`@iexexchanger/ui-schema`** is for [standalone tools](portable-themes.md#extend-one-brand) that read or validate UI configuration. The CLI already includes its validators.

Use Node.js 24.15 or later in the 24.x line, standalone Angular (`^22.2.6`), CDK (`^22.2.2`), TypeScript (`~6.0.3`) and Tailwind CSS 4. Check the [supported ranges](../package.json), [source terms](../README.md#license) and [third-party notices](../THIRD_PARTY_NOTICES.md) before copying code.

## Install your first components

Run the CLI with `@latest` to use the current npm release without adding a CLI dependency. Skip `init` in an initialized app. Omit `--preset graphite` to keep an existing palette. In a workspace with several apps, append `--project web` to each CLI command, replacing `web` with your project name.

### npm

```sh
npx @iexexchanger/ui-cli@latest init --preset graphite
npx @iexexchanger/ui-cli@latest add button dialog select --save-base
npm install
```

### pnpm

```sh
pnpm dlx @iexexchanger/ui-cli@latest init --preset graphite
pnpm dlx @iexexchanger/ui-cli@latest add button dialog select --save-base
pnpm install
```

### Yarn

```sh
yarn dlx @iexexchanger/ui-cli@latest init --preset graphite
yarn dlx @iexexchanger/ui-cli@latest add button dialog select --save-base
yarn install
```

### Bun

```sh
bunx --bun @iexexchanger/ui-cli@latest init --preset graphite
bunx --bun @iexexchanger/ui-cli@latest add button dialog select --save-base
bun install
```

Check for `iex-ui.config.json`, `iex-ui.lock.json` and the new folders in `src/ui/components`. To add another family, replace the names after `add` with a [component name](components), for example `npx @iexexchanger/ui-cli@latest add attachment`. Run your package manager's install command after adding dependencies.

## Install from npm

For repeat use, install the CLI as a development dependency. If you used the quick start above, run just the install command for the CLI. Your existing configuration and components are ready to use. Commit the package manager's lockfile to share the resolved version. Use the local executable for [MCP](assistant.md#start-the-local-server) and for previews against that exact catalog.

### npm project

```sh
npm install --save-dev @iexexchanger/ui-cli
npm exec -- iex-ui init --preset graphite --dry-run
npm exec -- iex-ui init --preset graphite
npm install
npm exec -- iex-ui add button dialog select --save-base --dry-run
npm exec -- iex-ui add button dialog select --save-base
npm install
```

### pnpm project

```sh
pnpm add -D @iexexchanger/ui-cli
pnpm exec iex-ui init --preset graphite --dry-run
pnpm exec iex-ui init --preset graphite
pnpm install
pnpm exec iex-ui add button dialog select --save-base --dry-run
pnpm exec iex-ui add button dialog select --save-base
pnpm install
```

### Other package managers

| Manager | Install the CLI | Check the project | Install dependencies |
| --- | --- | --- | --- |
| Yarn | `yarn add -D @iexexchanger/ui-cli` | `yarn iex-ui info --json` | `yarn install` |
| Bun | `bun add --dev @iexexchanger/ui-cli` | `bun run iex-ui info --json` | `bun install` |

The rest of this guide uses `pnpm exec iex-ui`. Replace that prefix with `npm exec -- iex-ui`, `yarn iex-ui` or `bun run iex-ui` for your project. With a one-off runner, keep using the launcher from [your first installation](#install-your-first-components).

### Package manager checks

- **pnpm auto-install.** Run `pnpm install` after a local `init` and after adding components. Otherwise pnpm can update its lockfile before a CLI command, even with `--dry-run`.
- **Blocked build scripts.** If pnpm reports `ERR_PNPM_IGNORED_BUILDS`, run `pnpm ignored-builds`. Review the listed dependencies, use [`pnpm approve-builds`](https://pnpm.io/cli/approve-builds) for scripts you trust and rerun `pnpm install --frozen-lockfile` with the updated lockfile.
- **New releases.** If Yarn reports `YN0016` and says the release is quarantined, check `yarn config get npmMinimalAgeGate`. Retry after the configured waiting period.
- **Yarn Plug'n'Play.** After switching an existing app to PnP, review `yarn iex-ui init --dry-run`, then run `yarn iex-ui init`. This migrates the old CDK stylesheet path to `@angular/cdk/overlay-prebuilt.css` without changing bundle names or injection settings.

## Use the installed components

Use the short name `button` or the registry address `@iex-ui/button` in the CLI. In Angular, use the configured import prefix, which defaults to `@ui`.

Choose a palette with `init --preset` or omit it to preserve the existing theme. The preset and Angular setup share one transaction. A changed managed palette stops the operation for review. To reproduce a complete design profile and a set of blocks, [apply a Create recipe](recipes.md) after initialization.

The `--save-base` option preserves the publisher's original files for [reviewed updates](cli-upgrades.md#review-a-merge-and-undo-an-update). Keep the private cache and rollback journal out of version control. Store separate copies of the application lockfile and installation record with the application.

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

For SSR, [configure event replay and i18n hydration](angular-configuration.md#preserve-form-edits-during-hydration) in the application’s shared providers. For Signal Forms that need to preserve text typed before hydration, use `ui-text-input`. A native `input[uiInput]` bound to `[formField]` can be reset to the model value by Angular. The CLI does not edit your bootstrap configuration.

Build your application in production mode and try a direct page load. If the built Angular Node SSR server rejects the local hostname, set `NG_ALLOWED_HOSTS=127.0.0.1,localhost` for that local process. Use the [hostnames configured for your deployment](https://angular.dev/best-practices/security) in production.

For automatic compact layouts, install Drawer and register [`provideUi()`](adaptive-controls.md#install-and-enable) once in the application or a route. Existing form bindings work in both anchored and modal presentations. Add the component families that your templates actually use.

```sh
pnpm exec iex-ui add drawer select app-shell master-detail form data-table --dry-run
pnpm exec iex-ui add drawer select app-shell master-detail form data-table
pnpm install
```

[Mobile host integration](mobile-host.md) is a separate `mobile-host` registry item. Applications supply their own bridge and any platform plugins they use. Review the [responsive layout options](angular-configuration.md#scope-layout-and-touch-settings) before customizing individual controls.

## Plugins and integrations

Use the registry name with `add`. The CLI copies the chosen adapter and its dependencies. Register only the providers you need, either in your application or on the relevant route. For example, add the Select editor to an existing generated form.

```sh
pnpm exec iex-ui add form-select-editor --dry-run
pnpm exec iex-ui add form-select-editor --save-base
pnpm install
```

Merge the provider into your existing configuration. Keep the other providers and adjust the import for your configured prefix.

```ts
import type { ApplicationConfig } from '@angular/core';
import { provideUiSelectEditor } from '@ui/integrations/form-editors/select';

export const appConfig: ApplicationConfig = {
    providers: [provideUiSelectEditor()],
};
```

| Registry item | When to use it |
| --- | --- |
| `form-select-editor`, `form-combobox-editor`, `form-date-editor` | Pick one editor. Register [Select](providers.md#provideuiselecteditor), [Combobox](providers.md#provideuicomboboxeditor) or [Date](providers.md#provideuidateeditor). |
| `form-editors` | Use [provideUiFormEditors()](providers.md#provideuiformeditors) once for all three editors. |
| `ui-sdk` | Follow the [UI SDK setup](ui-sdk.md) for the specific behavior you need. |
| `mobile-host` | Connect a [native bridge](mobile-host.md). Your application installs any platform plugins. |
| `devtools` | Register [provideUiDevtools()](providers.md#provideuidevtools) at development bootstrap. |

Build the app, open a form that uses the editor and verify selection and keyboard navigation. For editor integrations with coding assistants, follow [MCP and Skills](assistant.md).

## Choose optional dependencies

Set `icons` and `naturalDates` in `iex-ui.config.json` before adding components. Lucide is the default. Use `"icons": "none"` for built-in control indicators or `"icons": "fontawesome"` to replace them with your own definitions. The [icon guide](icons.md) covers all four modes.

Set `"naturalDates": false` to install Date Picker without the natural language parser or `chrono-node`. Keep the default for `parseNaturalDate`. Numeric input and calendar navigation work in either mode.

When changing an existing application, remove references to features you are disabling from your own code and review the full installation.

```sh
pnpm exec iex-ui update --dry-run
pnpm exec iex-ui update --backup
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

Run these commands in your application to apply the setting and check which prefix the CLI reads.

```sh
pnpm exec iex-ui init --dry-run
pnpm exec iex-ui init
pnpm install
pnpm exec iex-ui info
pnpm exec iex-ui add @iex-ui/button
pnpm install
```

```ts
import { UiButtonComponent } from '@iexui/components/button';
```

The registry address stays `@iex-ui/button`. The CLI maps `@iexui/*` to `aliases.ui` and adds more specific paths for components, core, styles and utilities. This includes the bare `@iexui/utils` barrel. Integrations use the root mapping. Installed sources use relative imports, so the prefix does not move files or change their checksums.

With an explicit `importPrefix`, `add`, `blocks add` and `update` also apply missing paths. In a workspace with several applications, pass `--project web` to target the `web` build and its variants. Without a selection, installation leaves those builds untouched. An existing mapping to a different location stops the operation before any writes. Pick another prefix or reconcile that mapping first.

### Move existing imports

Existing paths remain available during migration. To move selected application files from `@ui` to the configured prefix, preview and apply the same command.

```sh
pnpm exec iex-ui codemod src/app/app.ts --from-prefix @ui --dry-run
pnpm exec iex-ui codemod src/app/app.ts --from-prefix @ui --apply
```

Replace the example file with one or more paths relative to the application. This mode changes only literal module references to files recorded in `iex-ui.lock.json`. It leaves templates, comments and other packages alone. Keep old mappings until all consumers have moved. To return to the default, set `importPrefix` to `@ui`, rerun `init` and pass the old prefix to `--from-prefix`.

## Choose components

```sh
pnpm exec iex-ui search "select"
pnpm exec iex-ui compare native-select select combobox
pnpm exec iex-ui explain select
pnpm exec iex-ui check-compatibility select --json
pnpm exec iex-ui doctor
```

Use `search` to find components by name or selector, `compare` to identify shared dependencies, and `explain` to inspect installed files and CSS variables. Both `doctor` and `check-compatibility` check declared version ranges. Build your application after installation to verify the result.

## Update without losing local changes

Track the installed sources, `iex-ui.config.json`, `iex-ui.lock.json` and your package manager's lockfile in Git. The iEX UI lockfile records the registry revision and checksums of installed files.

To compare your installation with the latest catalog, update the CLI dependency with your package manager. For example, run `npm install --save-dev @iexexchanger/ui-cli@latest` or `pnpm add -D @iexexchanger/ui-cli@latest`. Replacing the CLI leaves the copied sources intact.

```sh
pnpm exec iex-ui status
pnpm exec iex-ui outdated --json
pnpm exec iex-ui diff
pnpm exec iex-ui update --dry-run
pnpm exec iex-ui update --backup
```

Review the preview before applying the update. The `--backup` flag saves a [rollback patch](cli-upgrades.md#review-a-merge-and-undo-an-update). If the dependency list changes, run your package manager's install command. See the [migration guide](migration.md) for retired files and replacement imports.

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

To start tracking files you copied manually, run `pnpm exec iex-ui migrate button --dry-run`, then repeat the command without `--dry-run`. Migration records matching files in the installation lockfile. It does not support `--force`.

## Forms, focus, and accessibility

- In Signal Forms, `[formField]` supplies the field name. Omit a separate `[name]` binding. To keep names stable across server rendering and hydration, name the form, for example `form(data, schema, { name: 'profile' })`.
- [Form](components/form.md) uses `uiFormControl` to associate the label, description, and error state with the focusable element. Use `UI_FORM_CONTROL_BRIDGE` for composite fields with multiple focus targets. Increment `errorRevision` if the server returns the same error after the user dismisses it.
- In [Select](components/select.md), [Tabs](components/tabs.md), Toggle, and Toggle Group, an explicit model or form value takes precedence over the initial value. This includes `null` and `false`. [Number Field](components/number-field.md) keeps its model typed as `number | null` regardless of the display format.
- Put `uiTooltipTrigger` on the button that opens the [Tooltip](components/tooltip.md). With nested overlays, Escape closes the top layer. [Dialog](components/dialog.md) keeps the first result passed to `close(result)`. Even late subscribers receive that result through `afterClosed()`.

For more options, see the [registry](../registry/README.md), [named sources](registry-sources.md), and [UI SDK](ui-sdk.md) guides.
