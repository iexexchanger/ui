# @iexexchanger/ui-cli

Add editable [iEX UI components](https://ui.iexexchanger.com/components) to an Angular application. The CLI copies the source files into your project, configures Tailwind CSS v4 and records what it installed. You can style the components and review future updates in Git.

The CLI includes the component catalog, configuration checks and a local MCP server. No separate schema package is required.

## Install and add components

Use Node.js 24.15 or later in the 24.x line and a [compatible Angular workspace](https://ui.iexexchanger.com/docs/installation). Open the directory containing `angular.json` and choose one package manager. Skip `init` if you already have `iex-ui.config.json`.

### Run once with npx

```sh
npx @iexexchanger/ui-cli@latest init
npx @iexexchanger/ui-cli@latest add alert
npm install
```

### Run once with pnpm

```sh
pnpm dlx @iexexchanger/ui-cli@latest init
pnpm dlx @iexexchanger/ui-cli@latest add alert
pnpm install
```

`init` sets up styles and import paths. `add alert` copies [Alert](../../docs/components/alert.md) and its dependencies. The last command installs the packages added to `package.json`.

If pnpm reports `ERR_PNPM_IGNORED_BUILDS`, review the scripts with `pnpm ignored-builds`. Use [`pnpm approve-builds`](https://pnpm.io/cli/approve-builds) for packages you trust, then run `pnpm install` again.

## Use the components

With the default configuration, the files are in `src/ui/components/alert`. Import them from your application using the `@ui` alias.

```ts
import { Component } from '@angular/core';
import { UiAlertComponent, UiAlertTitleComponent } from '@ui/components/alert';

@Component({
    selector: 'app-save-status',
    imports: [UiAlertComponent, UiAlertTitleComponent],
    template: `
        <ui-alert role="status">
            <ui-alert-title>Changes saved</ui-alert-title>
        </ui-alert>
    `,
})
export class SaveStatusComponent {}
```

Import `SaveStatusComponent` into the page that displays the confirmation and place `<app-save-status />` in its template. You should see **Changes saved**.

## Install the CLI locally

For a team or a coding assistant, add the CLI as a development dependency and commit your lockfile. If you followed the quick start, run only the first line. For an existing Angular app without iEX UI, the full example adds the Graphite palette, Button, Dialog and Select.

### npm

```sh
npm install --save-dev @iexexchanger/ui-cli
npm exec -- iex-ui init --preset graphite
npm install
npm exec -- iex-ui add button dialog select --save-base
npm install
```

### pnpm

```sh
pnpm add -D @iexexchanger/ui-cli
pnpm exec iex-ui init --preset graphite
pnpm install
pnpm exec iex-ui add button dialog select --save-base
pnpm install
```

Use `npm exec -- iex-ui` or `pnpm exec iex-ui` for subsequent commands. Omit `--preset graphite` to keep your palette. The `--save-base` flag saves the original files so the CLI can compare your edits with future releases.

## Commands

To preview a change without installing the CLI locally, use the same launcher as in the quick start.

```sh
npx @iexexchanger/ui-cli@latest add dialog --dry-run
```

Use `pnpm exec iex-ui` or `npm exec -- iex-ui` in your application. Run `iex-ui --help` through the same runner for the full command list.

Use either `button` or `@iex-ui/button` for a component. Blocks use the same namespace, for example `pnpm exec iex-ui blocks view @iex-ui/search-toolbar`. The CLI keeps short names in the lockfile, so you can switch between the two forms without reinstalling anything.

| Command                                   | Purpose                                                                                                         |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `info`                                    | Show the registry and import prefix. JSON includes project paths, options, installed items and their revision.  |
| `validate`                                | Check the registry, configuration, source files, and indexes.                                                   |
| `list`                                    | List all registry items.                                                                                        |
| `registry list` / `registry health`       | Inspect the bundled catalog or a [named source](../../docs/registry-sources.md).                                |
| `registry fetch`                          | Verify an HTTPS source and save a separate snapshot.                                                            |
| `search <query>`                          | Find items by name, description, or selector metadata.                                                          |
| `view <item>`                             | Show an item’s description and files.                                                                           |
| `view-file <item> <path>`                 | Print a source file from the registry.                                                                          |
| `init`                                    | Configure Angular, path aliases, Tailwind, foundation styles, and localization.                                 |
| `add <item...>`                           | Install items and their registry dependencies, skipping identical files.                                        |
| `status` / `diff`                         | Inspect installed files and compare versions.                                                                   |
| `update`                                  | Apply changes relative to the recorded installation.                                                            |
| `migrate <item...>`                       | Start tracking an existing installation whose files match the registry.                                         |
| `impact <item>` / `inventory`             | Explain dependencies or find potentially unused sources.                                                        |
| `codemod <files...>`                      | Preview supported application import and template migrations.                                                   |
| `codemod <files.ts...> --from-prefix @ui` | Preview moving installed imports to the configured prefix. Use `--apply` to write the changes.                  |
| `release` / `rollback`                    | Compare a recorded release or preview a saved inverse patch.                                                    |
| `init --preset <name>`                    | Apply a built-in palette in the Angular setup transaction.                                                      |
| `recipe <file.json>`                      | Preview a [Create recipe](../../docs/recipes.md) or apply it with `--apply`.                                    |
| `registry connect <url-pattern>`          | Preview the [external client namespace and paths](../../docs/audits/registry-client.md) before using `--apply`. |
| `mcp` / `skill`                           | Start a read-only [MCP session](../../docs/assistant.md) or print optional assistant instructions.              |

See the [upgrade guide](../../docs/cli-upgrades.md) for conflict resolution, rollback, pinned snapshots and migration examples.

## Configuration and dependencies

Set `"importPrefix": "@iexui"` in the application's `iex-ui.config.json` to import Button from `@iexui/components/button`. The default is `@ui`. The registry address remains `@iex-ui/button`. Follow the [installation guide](../../docs/installation-and-contracts.md#choose-an-import-prefix) to change the prefix in an existing project.

Before writing configuration, `init` checks the declared versions of Angular, its compiler and build packages, TypeScript, and RxJS against the version ranges bundled with the CLI. The `validate` command checks each item’s imports against its own files and declared dependencies. A source file in an unrelated component cannot satisfy a missing dependency.

Set `tailwind.cssVariables` to `true`. The CLI requires semantic CSS variables and rejects `false` before writing configuration, source files, or installation records.

The `add` command uses the version ranges in the catalog’s [peer dependencies](../../package.json). It writes the source files and application manifest in a single transaction that rolls back on failure.

## Track existing files

The `migrate` command records only files that already exist and match the registry. It creates no source files, leaves `package.json` untouched, and rejects `--force`.

Both `status` and `diff` report `removed-upstream` when an item drops a file. The local copy stays in place. The report distinguishes unchanged, modified, and missing local files. A shared file still used by another installed item stays current.

## Coding assistants

If your project installs the CLI in `node_modules`, run this command from the project root to link the bundled Angular skill. Review the suggested skills and clients. The command also scans other dependencies.

```sh
npx skills sync
```

Review any changes to `.gitignore` and `skills-lock.json`. Restart your assistant and check that it lists `iex-ui` once.

With Yarn Plug’n’Play, skip sync and run `yarn iex-ui skill` to print the bundled Markdown. You can also print it with `npm exec -- iex-ui skill`, `pnpm exec iex-ui skill` or `bun run iex-ui skill`.

[Connect the MCP server](https://ui.iexexchanger.com/docs/mcp) to let an assistant search the catalog, read component APIs and preview installations without changing your project. If you use a one-off launcher, [install the skill from GitHub](https://ui.iexexchanger.com/docs/skills) instead.

[All commands](https://ui.iexexchanger.com/docs/cli) · [Yarn and Bun](https://ui.iexexchanger.com/docs/installation#run-once) · [Review updates](../../docs/cli-upgrades.md) · [Schema for tooling](../schema/README.md) · [Contributing](../../CONTRIBUTING.md#test-the-local-cli)

## License

© 2027 [iEXExchanger](https://iexexchanger.com/). All rights reserved. Check the [license](../../LICENSE) before copying, modifying or distributing code. [Third-party notices](../../THIRD_PARTY_NOTICES.md).
