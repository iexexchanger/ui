# iEX UI registry

The registry maps Angular component source files to installation paths and lists each item’s dependencies. The [`@iexexchanger/ui-cli` npm package](../docs/installation-and-contracts.md#install-from-npm) includes the full catalog. The `add` command copies only the items you select and their dependencies into your Angular application. No separate registry package is required.

## Browse the catalog

Run these commands from your initialized Angular workspace. With npm, replace `pnpm exec iex-ui` with `npm exec -- iex-ui`.

```sh
pnpm exec iex-ui list
pnpm exec iex-ui search button
pnpm exec iex-ui view @iex-ui/button --json
pnpm exec iex-ui view-file button packages/ui/components/button/button.component.ts
pnpm exec iex-ui explain button
pnpm exec iex-ui registry health @iex-ui
pnpm exec iex-ui add @iex-ui/button --dry-run
```

`button` and `@iex-ui/button` refer to the same local item. The CLI records it once as `button` in `iex-ui.lock.json`. The default Angular import is `@ui/components/button`. Changing [`importPrefix`](../docs/installation-and-contracts.md#choose-an-import-prefix) changes application imports while keeping the catalog metadata, item addresses and file locations stable.

In the [Button manifest](items/button.json), `files[].path` identifies a file in the repository. The CLI resolves `files[].target` relative to your application’s configured installation directories. The `registryDependencies` array lists other items the CLI installs alongside Button. The `dependencies` array names external packages. Their version ranges come from `peerDependencies` in [package.json](../package.json).

To compare several items, run `pnpm exec iex-ui analyze button input --json`. The `size` command reports the source size and the sum of the individually compressed file sizes. Your application’s final bundle size also depends on imports and build optimizations. The `duplicates` command distinguishes identical files from shared dependencies.

## Registry files

| File | Contents |
| --- | --- |
| [registry.json](registry.json) | Name, version, framework, and full catalog |
| [index.json](index.json) | Flat array of catalog items |
| [items/](items/) | Individual JSON files for components, foundation layers, and integrations |
| [Registry schema](schema/iex-registry.schema.json) | Manifest structure |
| [Project schema](schema/iex-ui-config.schema.json) | Supported fields in `iex-ui.config.json` |

## Install shared layers

You can install `styles`, `utils`, `overlay`, `theme`, `viewport` and `behavior` separately. Import headless selection, async options and commands from `@ui/core/behavior`. For worker-backed search, install `local-search` and import `@ui/utils/local-search`. [UI SDK](../docs/ui-sdk.md) has its own optional registry item.

The CLI adds `utils-native-forms` and `utils-virtual-list` only for families that import those helpers. Button keeps the public `@ui/utils` entry point without installing Angular Forms or virtual lists. The helper files keep their existing paths when another family needs them.

Catalog manifests describe the default installation. Set [`icons`](../docs/icons.md) in `iex-ui.config.json` to use the local `control-symbols` item in place of Lucide. Set `"naturalDates": false` to omit Date Picker’s natural-language parser, its public export and `chrono-node`. Use `add --dry-run` to inspect the configured plan. For an existing installation, review `update --dry-run` and any files marked `removed-upstream` before removing obsolete sources or packages.

## Rebuild the registry

Run the build, check and export scripts below from the root of the [iEX UI checkout](../docs/installation-and-contracts.md#install-your-first-components). After changing source files, regenerate the catalog and run both checks. The generator owns the catalog JSON files in this directory.

```sh
pnpm run registry:build
pnpm run registry:check
pnpm run registry:validate
```

The `registry:check` script compares the expected output with the files on disk without writing changes. The `registry:validate` script checks configuration, indexes, and source files. It also verifies that each item can resolve its imports from its own files and declared dependencies.

## Export a static catalog

For a versioned export, [stage a release](../docs/releasing.md). To configure a client with `iex-ui registry connect <url-pattern>`, see the [external client comparison](../docs/audits/registry-client.md). For a smaller offline snapshot, [fetch individual families](../docs/registry-sources.md).

Choose a separate output directory to publish the catalog and source files on a static host.

```sh
pnpm run registry:export --output dist/registry-export
pnpm run registry:export --output dist/registry-export --check
```

The export writes `registry.json`, `r/registry.json`, and one `r/<name>.json` per item. Each item file embeds source text for its component, example, or [block](../docs/themes-and-blocks.md). The indexes contain only metadata and paths. The catalog name is `iex-ui`. Items refer to each other by their full names, such as `@iex-ui/button`.

Each item’s `meta.contentHash` covers the files you receive, including rewritten imports and embedded assets. To verify it, take each file’s `path` and `content` in manifest order, join all values with a single null byte, and compute the SHA-256 digest of the UTF-8 bytes. For items from the source registry, `meta.sourceContentHash` preserves the original checksum. The exporter rejects dependency cycles before writing any files.

The export stays on your machine until you choose to host it. To read a hosted copy, map `@iex-ui` to the item URL in a client that supports the static catalog format. Replace the example host with your own.

```json
{
  "registries": {
    "@iex-ui": "https://catalog.example.org/r/{name}.json"
  }
}
```

Add this mapping to the external client’s `components.json`. The URL is enough to browse the catalog. To install components, the client also needs your project’s paths, aliases, and stylesheet settings. Keep the local source in `iex-ui.config.json` for Angular project setup and installation.

[Named CLI sources](../docs/registry-sources.md) use a separate format. The `registry fetch` command expects the original `registry/registry.json` manifest, a `package.json` file, and the `packages/ui/` source tree.
