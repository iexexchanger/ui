# iEX UI CLI

The CLI copies Angular source files from the iEX UI registry into your project and compares upstream changes with the version you installed. Check the [repository terms](../../README.md#license) before using or modifying the code.

## Run the CLI

In your [Angular workspace](../../docs/installation-and-contracts.md#choose-a-package), install the CLI as a development dependency. The package includes the component registry, schema validators, templates and [local MCP server](../../docs/assistant.md).

```sh
pnpm add -D -E @iexexchanger/ui-cli@2.0.0
pnpm exec iex-ui init --preset graphite
pnpm exec iex-ui add button dialog --save-base
pnpm install
```

Pass `--dry-run` to `init` or `add` to preview changes. Omit `--preset graphite` to keep the current palette. See the [npm instructions](../../docs/installation-and-contracts.md#install-from-npm) or [install a verified archive](../../docs/installation-and-contracts.md#install-from-a-team-archive) for other installation options.

## Run from a checkout

Use Node.js 24.15 or later in the 24.x line and pnpm 12.21.0. Run these commands from the repository root. The first command creates a local lockfile for a fresh checkout. Replace `../client-app` with your application directory.

```bash
pnpm install --lockfile-only --ignore-scripts
pnpm install --frozen-lockfile
pnpm run cli validate
pnpm run cli search button
pnpm run cli view button
pnpm run cli init --cwd ../client-app --dry-run
pnpm run cli init --cwd ../client-app
pnpm run cli add @iex-ui/button dialog --cwd ../client-app --dry-run
pnpm run cli add @iex-ui/button dialog --cwd ../client-app
```

Review each preview before running the command without `--dry-run`. The `add` command needs the configuration that `init` writes to your application. Subsequent CLI runs reuse the existing build. TypeScript loads on demand for setup and installation.

## Commands

Use `pnpm exec iex-ui` or `npm exec -- iex-ui` in your application. From the iEX UI repository root, use `pnpm run cli` and add `--cwd ../client-app` for application commands.

Use either `button` or `@iex-ui/button` for a component. Blocks use the same namespace, for example `pnpm exec iex-ui blocks view @iex-ui/search-toolbar`. The CLI keeps short names in the lockfile, so you can switch between the two forms without reinstalling anything.

| Command | Purpose |
| --- | --- |
| `info` | Show the registry and import prefix. JSON includes project paths, options, installed items and their revision. |
| `validate` | Check the registry, configuration, source files, and indexes. |
| `list` | List all registry items. |
| `registry list` / `registry health` | Inspect the checkout or a [named source](../../docs/registry-sources.md). |
| `registry fetch` | Verify an HTTPS source and save a separate snapshot. |
| `search <query>` | Find items by name, description, or selector metadata. |
| `view <item>` | Show an item’s description and files. |
| `view-file <item> <path>` | Print a source file from the registry. |
| `init` | Configure Angular, path aliases, Tailwind, foundation styles, and localization. |
| `add <item...>` | Install items and their registry dependencies, skipping identical files. |
| `status` / `diff` | Inspect installed files and compare versions. |
| `update` | Apply changes relative to the recorded installation. |
| `migrate <item...>` | Start tracking an existing installation whose files match the registry. |
| `impact <item>` / `inventory` | Explain dependencies or find potentially unused sources. |
| `codemod <files...>` | Preview supported application import and template migrations. |
| `codemod <files.ts...> --from-prefix @ui` | Preview moving installed imports to the configured prefix. Use `--apply` to write the changes. |
| `release` / `rollback` | Compare a recorded release or preview a saved inverse patch. |
| `pack <new-directory>` | Stage a standalone [private CLI](../../docs/cli-upgrades.md#build-a-private-cli-archive) from a checkout. |
| `init --preset <name>` | Apply a built-in palette in the Angular setup transaction. |
| `recipe <file.json>` | Preview a [Create recipe](../../docs/recipes.md) or apply it with `--apply`. |
| `registry connect <url-pattern>` | Preview the [external client namespace and paths](../../docs/audits/registry-client.md) before using `--apply`. |
| `mcp` / `skill` | Start a read-only [MCP session](../../docs/assistant.md) or print optional assistant instructions. |

See [Review and reproduce CLI upgrades](../../docs/cli-upgrades.md) for reviewed merges, rollback, pinned snapshots, migration examples and private archives.

## Configuration and dependencies

Set `"importPrefix": "@iexui"` in the application's `iex-ui.config.json` to import Button from `@iexui/components/button`. The default is `@ui`. The registry address remains `@iex-ui/button`. Follow [Choose an import prefix](../../docs/installation-and-contracts.md#choose-an-import-prefix) to apply the setting, select a workspace project or migrate existing code.

Before writing configuration, `init` checks the declared versions of Angular, its compiler and build packages, TypeScript, and RxJS against the repository manifest. The `validate` command checks each item’s imports against its own files and declared dependencies. A source file in an unrelated component cannot satisfy a missing dependency.

Set `tailwind.cssVariables` to `true`. The CLI requires semantic CSS variables and rejects `false` before writing configuration, source files, or installation records.

The `add` command adds missing npm dependencies to your application’s `package.json` using the versions in the repository’s `peerDependencies`. It writes the source files and manifest in a single transaction that rolls back on failure. Use `--dry-run` to inspect new and existing files without writing to disk.

The CLI leaves package installation to you. In your application directory, run `pnpm install`, `npm install`, `yarn install`, or `bun install` according to your project’s package manager and lockfile.

## Track existing files

The `migrate` command records only files that already exist and match the registry. It creates no source files, leaves `package.json` untouched, and rejects `--force`.

Both `status` and `diff` report `removed-upstream` when an item drops a file. The local copy stays in place. The report distinguishes unchanged, modified, and missing local files. A shared file still used by another installed item stays current.

See the [installation guide](../../docs/installation-and-contracts.md) for Angular version requirements, conflict handling, and update rules.
