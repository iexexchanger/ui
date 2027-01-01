# Prepare an iEX UI release

Keep the workspace packages private. Start with a clean checkout, the [repository toolchain](../CONTRIBUTING.md)
and a frozen local lockfile. Choose either the public npm pair or the private CLI channel.
Both staging commands only write local files.

## Prepare the npm packages

Use one unused version for `@iexexchanger/ui-cli` and `@iexexchanger/ui-schema`.
Check that both names belong to the intended organization and that you have approval to
distribute the included sources under the existing terms. Run the following from the
checkout root, replacing `2.0.0` with the release version.

```sh
pnpm run npm:pack --version 2.0.0
pnpm run npm:pack --version 2.0.0 --apply
pnpm run release:verify
pnpm run npm:verify --directory dist/npm/2.0.0 --report dist/verification/npm-2.0.0.json
pnpm run archive:verify --public --archive dist/npm/2.0.0/iexexchanger-ui-cli-2.0.0.tgz --report dist/verification/public-cli-2.0.0.json
```

The preview shows the source identity and destination. Applying the plan creates an immutable
directory under `dist/npm/` without changing the private candidate or stable channel.
The two tarballs use the same schema build. The CLI includes its validators and local MCP
server. Consumers only need the schema package when using its API directly.

Compare the commit and source digest in `release.json` with the [release report](quality.md#release-verification).
Keep all reports outside the staged directory. Review both tarballs with
`npm publish <archive.tgz> --dry-run --ignore-scripts --access public --tag next` and verify
their checksums against the reports. Publish only those two verified files with explicit
approval, starting with the schema. Do not publish a workspace or the entire staging directory.

Use the `next` tag for the initial upload. Install the exact versions from npm in clean
projects and check the downloaded files against the original tarballs before assigning
`latest` to either stable version. A published version cannot be reused. If a check fails,
keep the existing stable tags in place and prepare a corrected version.

The optional `server.json` describes the MCP launcher. The `site/` directory holds the
native and static catalogs with their notices. Listing the server or hosting the catalogs
requires a separate publication. Neither is required for the [local MCP server](assistant.md).

## Build a private CLI archive

For a local check without advancing a release channel, run these commands from the
[repository root](../CONTRIBUTING.md). Choose a new output directory.

```sh
pnpm run cli:build
pnpm run cli pack dist/private-cli --dry-run
pnpm run cli pack dist/private-cli
cd dist/private-cli
npm pack --ignore-scripts
```

If the directory appears during preparation, the CLI stops before writing the package. The checkout command verifies the source hashes and packages the compiled CLI, schema, templates and exact catalog. The staged manifest records the catalog revision in `iexRegistryRevision` and pins direct runtime dependency versions. The package stays private. No command publishes it.

To label an individual test archive, add `--version 0.2.0-rc.1` to both `pack` commands. Use a canonical version without a leading v, range or build metadata. This sets the version on the staged CLI, its bundled registry and catalog package metadata. It leaves the source checkout alone. The archive also includes component Markdown for [local assistant tools](assistant.md).

For a manual check, install the local package as a development dependency in an isolated
Angular application. Preview `init --template angular-app` or
`init --template angular-workspace` with `--dry-run` before applying it. Install dependencies,
preview `add button --dry-run`, then run `add button` and install any new dependencies.
Use [archive verification](archive-verification.md) for automated consumer checks.

## Stage a private iEX UI release

A version identifies one CLI archive, its Angular sources and its static catalog. The
candidate and stable channels are local JSON files. Both point at the same archive after
promotion. These commands leave the package private and never publish files.

## Choose a version

Use the [repository toolchain](../CONTRIBUTING.md) and run the commands from
the checkout root. Keep the resolved publisher lockfile with the build evidence outside
Git. The release records its checksum. Preserve upstream notices and review the rights
for the audience before distributing the package.

Choose a new SemVer version ahead of the current candidate. A compatible fix increments
the patch number, a compatible feature increments the minor number and a breaking
change needs a major version and migration instructions. The branch name and the
source manifest version do not uniquely identify a build.

For a disposable pilot on an edited tree, use a prerelease such as `0.2.0-rc.1`.
Use a clean checkout and the intended final version to prepare an archive eligible for
stable promotion. A prerelease keeps its own version forever. Rebuild and verify the
final version separately.

## Stage the candidate

```sh
pnpm run release:stage --version 0.2.0
pnpm run release:stage --version 0.2.0 --apply
```

The first command previews the destination and identifies the source revision. An
explicit `--dry-run` has the same effect. With `--apply`, the command builds the private
CLI, runs `npm pack --ignore-scripts`, generates the static export and checks the source
digest again before advancing `dist/releases/candidate.json`.

| File under `dist/releases/0.2.0/` | Purpose |
| --- | --- |
| `iex-ui-0.2.0.tgz` | Installable development dependency with the `iex-ui` executable and catalog |
| `catalog/` | [Native source registry](registry-sources.md), including the package manifest and original source tree |
| `registry.json`, `r/registry.json`, `r/<name>.json` | [Static registry](../registry/README.md#export-a-static-catalog) for clients that consume embedded files |
| `release.json` | Commit, source and lockfile digests, original and staged registry revisions, version ranges, changelog identity and archive checksum |
| `THIRD_PARTY_NOTICES.md` | Notices to preserve with the distributed artifacts |

The catalogs use the same release version. Their file checksums can differ because the
static exporter rewrites imports. A native registry URL ends in
`/0.2.0/catalog/registry/items/{name}.json`. The corresponding static URL ends in
`/0.2.0/r/{name}.json`. Staging creates local files only.

Existing version directories are immutable to the release command. Keep the full
`dist/releases/` directory between runs, including its channel records. If a process
was interrupted, check for a live staging process before moving an abandoned
`dist/releases/.staging/` directory aside. Inspect completed files before choosing a
new version.

## Verify the exact archive

Run the [source release suite](quality.md#release-verification) and the
[isolated archive checks](archive-verification.md) in order with the same Node version
and unchanged sources. Use this form for the first stable release.

```sh
pnpm run release:verify
pnpm run archive:verify --archive dist/releases/0.2.0/iex-ui-0.2.0.tgz --report dist/verification/archive-0.2.0.json
```

For each later release, pass the current stable archive to verify the transition.
For example, after staging `0.2.1` over stable `0.2.0`, run the following commands.

```sh
pnpm run release:verify
pnpm run archive:verify --archive dist/releases/0.2.1/iex-ui-0.2.1.tgz --previous dist/releases/0.2.0/iex-ui-0.2.0.tgz --report dist/verification/archive-0.2.1.json
```

Archive verification requires a fresh report path. Preserve any earlier report under
a different name before repeating a run. Keep source and archive reports outside the
release directory so they can be reviewed without changing the verified bytes.

Promotion requires a report covering the npm `consumer` application and both pnpm
applications, `consumer` and `sibling`. For the first stable release, a same-release
check records `previousSha256` as `null`. An upgrade check records the lowercase
SHA-256 digest of a different archive. Once a stable release exists, the digest must
match that release.

## Advance stable

```sh
pnpm run release:stage --version 0.2.0 --promote
pnpm run release:stage --version 0.2.0 --promote --apply
```

Use the version you just verified. The preview checks the current candidate, every
artifact digest, source identity, complete release stages, archive checks and the
previous stable archive when present. A mismatch stops promotion. The second command
advances `dist/releases/stable.json` without rebuilding or changing the package.

For an application rollback, install the earlier CLI archive and restore the
application's reviewed source and dependency state. The [CLI rollback](cli-upgrades.md#review-a-merge-and-undo-an-update)
can restore a saved source patch. Use the application package manager to reconcile
the dependency lockfile separately.
