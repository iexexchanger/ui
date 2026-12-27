# Stage a private iEX UI release

A version identifies one CLI archive, its Angular sources and its static catalog. The
candidate and stable channels are local JSON files. Both point at the same archive after
promotion. These commands leave the package private and never publish files.

## Choose a version

Use the [repository toolchain](installation-and-contracts.md) and run the commands from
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
