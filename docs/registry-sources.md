# Named registry sources

## Use the local catalog

New projects map `@iex-ui` to `./registry/items/{name}.json`. The [CLI installed from npm](installation-and-contracts.md#install-from-npm) resolves this path inside its bundled catalog. The [source checkout](installation-and-contracts.md#install-your-first-components) uses its own catalog. The `--cwd` option selects the application directory in either case.

Run these commands from your initialized Angular workspace. You can inspect the local catalog and copy sources offline. Your package manager may need network access to install new dependencies.

```sh
pnpm exec iex-ui registry list @iex-ui --json
pnpm exec iex-ui registry health @iex-ui
pnpm exec iex-ui add @iex-ui/button --dry-run
```

Use `--json` with `list` or `health` to see the registry version, revision, and file count. The revision changes when a source file changes and you rebuild the catalog, even if the package version stays the same.

Running `init` again preserves your current sources. If your configuration still points to a remote repository, change just the `@iex-ui` value in `iex-ui.config.json` to `./registry/items/{name}.json` to check the local catalog. The local catalog needs no `fetch` step.

## Configure a remote source

Use an HTTPS source to inspect a remote catalog, verify its files, and save a local snapshot. Fetching a snapshot leaves the installed components and their update source unchanged. The `add`, `update` and `migrate` commands use the local catalog by default. Supply both `--snapshot` and `--pin` to [install a reviewed snapshot offline](cli-upgrades.md#install-a-reviewed-snapshot-offline).

After [initializing your application](installation-and-contracts.md), add an entry to `registries` in the existing `iex-ui.config.json`. This example names the source `@team`. Replace the sample URL with your catalog’s address.

```json
{
  "registries": {
    "@team": "https://catalog.example.org/team/releases/1.2.3/registry/items/{name}.json"
  }
}
```

The URL must end in `/registry/items/{name}.json`. The CLI uses the path before that suffix as the root for `registry/registry.json`, `package.json`, and the `packages/ui/` source tree. Serve these files over public HTTPS. The CLI accepts no credentials, query parameters, fragments, or redirects.

## Inspect and fetch a snapshot

Run these commands in the workspace where you configured `@team`.

```sh
pnpm exec iex-ui registry list @team --json
pnpm exec iex-ui registry health @team@1.2.3
pnpm exec iex-ui registry fetch @team@1.2.3 --dry-run
pnpm exec iex-ui registry fetch @team@1.2.3
```

| Command | What it does |
| --- | --- |
| `list` | Reads the manifest and reports item names, version, and catalog revision. |
| `health` | Checks the manifest, names, paths, and dependency graph without downloading source files. |
| `fetch --dry-run` | Verifies package requirements, cached files and any missing downloads in memory. Writes nothing to disk. |
| `fetch` | Runs the same checks, saves the snapshot and reports its `directory` and `pin`. |
| `fetch @team button select` | Saves only Button, Select and their transitive dependencies. |

The version after the second `@` must match the manifest at the configured URL. To switch releases, change the URL. For reproducible downloads, use a fixed release or commit URL and compare the returned `sourceRevision` with the `revision` from `registry list`. Choose a publisher you trust. The hashes establish that the files match the manifest.

## Fetch selected components

Pass short item names after the source selector. Omit all names to keep a complete offline catalog.

```sh
pnpm exec iex-ui registry fetch @team@1.2.3 button select --dry-run --json
pnpm exec iex-ui registry fetch @team@1.2.3 button select --json
```

The CLI checks the whole dependency graph before resolving the selection. It includes shared dependencies once, preserves the publisher's item order and follows your icon configuration for built-in control symbols. The snapshot keeps every original file of a selected item so its checksum remains verifiable. For example, disabling natural dates still omits the parser from the installed app.

Compare `names`, `verifiedItems` and `files` with your intended selection. The `sourceRevision` identifies the complete publisher catalog. The `revision` identifies the saved catalog. A partial copy lives under `.iex-ui/registries/team/1.2.3/<sourceRevision>.<revision>/`. Reordering or repeating item names leaves the snapshot and pin unchanged.

Save the returned `directory` and `pin` separately from the snapshot. Set `SNAPSHOT` and `PIN` to the reviewed values. Preview a targeted update using the same selection.

```sh
pnpm exec iex-ui update button select --snapshot "$SNAPSHOT" --pin "$PIN" --dry-run
```

An update without names checks every installed item. If a partial snapshot omits any of them, the CLI stops before changing files. Fetch a full catalog to review upstream removals, or name only the families you intend to update. Fetch again after changing the icon configuration if the new mode requires additional dependencies.

## Reuse verified files

Every fetch reads the current manifest and package metadata. The CLI checks the exact destination first and considers up to seven other recent snapshots in the same namespace. An item can supply cached bytes only when the files match its current publisher hash. The CLI verifies the assembled selection again before saving. No extra cache directory is needed.

The `cachedFiles` and `downloadedFiles` counts cover source files only. A repeated fetch can report zero downloaded files and still check updated dependency requirements. A genuinely offline install uses the reviewed snapshot and pin directly.

## Inspect the local files

The example saves a snapshot under `.iex-ui/registries/team/1.2.3/<revision>/`. It contains the index, item descriptions, source files and a minimal `package.json` with `peerDependencies`. When the publisher declares Angular, TypeScript or RxJS development dependencies, the snapshot keeps their version ranges for offline compatibility checks. It omits scripts and unrelated development tools. The CLI never runs the downloaded code or installs packages.

Fetching the same content again returns `changed: false`. If you edit the saved files, the CLI stops before overwriting them.

A single fetch supports up to 1,024 items and 4,096 source files. The size limits are 4 MiB per response and 64 MiB across unique source files. The CLI makes up to four requests at a time, with a 20-second timeout per resource.

To publish JSON with the file contents embedded, use the [static registry export](../registry/README.md). It uses a separate format.
