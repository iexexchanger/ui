# iEX UI CLI

Install editable Angular components and Tailwind CSS v4 styles in your application. The CLI includes the component [registry](../../registry/README.md), validators, templates and a [local MCP server](../../docs/assistant.md). Check the [repository terms](../../README.md#license) before copying or modifying the code.

## Install and add components

Use Node.js 24.15 or later in the 24.x line and a [compatible Angular workspace](../../docs/installation-and-contracts.md). Run one of the following sequences in the directory containing `angular.json`. Skip `init` if the project already has an iEX UI configuration.

To preview a change, append `--dry-run` to `init` or `add`. Omit `--preset graphite` to keep your current palette. In a workspace with multiple applications, add `--project web` to both commands, replacing `web` with your application name.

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

The CLI updates `package.json` when it needs new dependencies. Run your package manager after each step to install them. The `--save-base` flag saves the original files so you can [compare and merge updates](../../docs/cli-upgrades.md) after editing your copy.

## Use the components

Import each component from its own entry point. With the default settings, import [Button](../../docs/components/button.md) from the following path.

```ts
import { UiButtonComponent } from '@ui/components/button';
```

Add `UiButtonComponent` to the Angular component’s `imports` and use `<button uiButton type="button">Save</button>` in its template. See the [Dialog](../../docs/components/dialog.md) and [Select](../../docs/components/select.md) examples for the parts each control needs.

## Run once with npx

To add [Alert](../../docs/components/alert.md) without saving the CLI as a development dependency, run these commands in an npm project. Skip the first two commands if you already initialized iEX UI.

```sh
npx @iexexchanger/ui-cli@latest init
npm install
npx @iexexchanger/ui-cli@latest add alert
npm install
```

## Commands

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

[Documentation](../../docs/README.md) · [Contribute to the CLI](../../CONTRIBUTING.md#test-the-local-cli)
