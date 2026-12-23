# Named registry sources

## Use the local catalog

New projects map `@iex-ui` to `./registry/items/{name}.json`. The CLI reads this catalog from its own checkout, even when `--cwd` points to a separate Angular project. Once you have the checkout and its dependencies, you can inspect and copy components without a network connection.

```sh
pnpm run cli registry list @iex-ui --json
pnpm run cli registry health @iex-ui
pnpm run cli add @iex-ui/button --cwd ../my-app --dry-run
```

Use `--json` with `list` or `health` to see the registry version, revision, and file count. The revision changes when a source file changes and you rebuild the catalog, even if the package version stays the same.

Running `init` again preserves your current sources. If your configuration still points to a remote repository, change just the `@iex-ui` value in `iex-ui.config.json` to `./registry/items/{name}.json` to use the checkout for named catalog checks. The local catalog needs no `fetch` step.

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

Run these commands from the iEX UI repository. Replace `../my-app` with the application directory that contains the registry configuration.

```sh
pnpm run cli registry list @team --cwd ../my-app --json
pnpm run cli registry health @team@1.2.3 --cwd ../my-app
pnpm run cli registry fetch @team@1.2.3 --cwd ../my-app --dry-run
pnpm run cli registry fetch @team@1.2.3 --cwd ../my-app
```

| Command | What it does |
| --- | --- |
| `list` | Reads the manifest and reports item names, version, and catalog revision. |
| `health` | Checks the manifest, names, paths, and dependency graph without downloading source files. |
| `fetch --dry-run` | Downloads sources into memory, checks dependencies, and verifies the SHA-256 hash of each item. Writes nothing to disk. |
| `fetch`           | Runs the same checks, saves the snapshot and reports its `directory` and `pin`.                                         |

The version after the second `@` must match the manifest at the configured URL. To switch releases, change the URL. For reproducible downloads, use a fixed release or commit URL and compare the returned `revision`. Choose a publisher you trust. The hashes establish that the files match the manifest.

## Inspect the local files

The example saves a snapshot under `.iex-ui/registries/team/1.2.3/<revision>/`. It contains the index, item descriptions, source files and a minimal `package.json` with `peerDependencies`. When the publisher declares Angular, TypeScript or RxJS development dependencies, the snapshot keeps their version ranges for offline compatibility checks. It omits scripts and unrelated development tools. The CLI never runs the downloaded code or installs packages.

Fetching the same content again returns `changed: false`. If you edit the saved files, the CLI stops before overwriting them.

A single fetch supports up to 1,024 items and 4,096 source files. The size limits are 4 MiB per response and 64 MiB across unique source files. The CLI makes up to four requests at a time, with a 20-second timeout per resource.

To publish JSON with the file contents embedded, use the [static registry export](../registry/README.md). It uses a separate format.
