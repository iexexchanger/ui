# Review and reproduce CLI upgrades

Updating the CLI changes its catalog. To bring those changes into your application, [review the source changes](installation-and-contracts.md#update-without-losing-local-changes). If you edited the copied files, [preview a merge](#review-a-merge-and-undo-an-update) before applying it.

Run the examples in your initialized Angular workspace with the [CLI installed locally](installation-and-contracts.md#install-from-npm). With npm, replace `pnpm exec iex-ui` with `npm exec -- iex-ui`. Paths for `codemod` and `--snapshot` are relative to the working directory selected by `--cwd`, which defaults to the current directory.

## Find affected components

Before upgrading, run these checks against the catalog revision you installed. Use `impact` for shared dependencies and `inventory` for application usage.

```sh
pnpm exec iex-ui impact utils --json
pnpm exec iex-ui impact button --json
pnpm exec iex-ui inventory --json
```

`impact` follows the published catalog. Each entry in `affected` gives one shortest route from a dependent to your chosen item. Each entry in `packages` starts with that item and ends at the registry item declaring the external package.

`inventory` checks static imports, re-exports, literal dynamic imports, Angular selectors and transitive dependencies. It scans application TypeScript and HTML, including inline templates on both `@Component` and namespace imports such as `@ng.Component`. It follows type queries and resolves emitted `.js` import paths back to managed TypeScript sources. It skips managed files, hidden directories and common build outputs.

Treat `unused` as a review list. The scanner understands relative imports and the configured iEX UI aliases. Custom aliases, generated code, stylesheets and references in other projects can escape detection. Unresolved dynamic imports or templates move unconfirmed items to `uncertain`. The report lists the corresponding files under `unresolvedFiles`. The command never deletes anything.

## Review a merge and undo an update

### Save the original files

Save the original files when you install Button. Skip this step if you already installed it with `--save-base`.

```sh
pnpm exec iex-ui add button --save-base
pnpm install
```

Use `--save-base` while the catalog still matches the version you installed. It saves the original source in a content-addressed directory under `.iex-ui/bases/`. You can also use it with `migrate` or `update`. The lockfile records publisher hashes, so local edits remain visible after a successful merge.

### Preview and apply the merge

[Update the CLI](installation-and-contracts.md#install-from-npm) and preview the merge. Review the patch before adding `--apply`. Run both commands against the same catalog and working tree because each invocation computes the patch again.

```sh
pnpm exec iex-ui update button --merge
pnpm exec iex-ui update button --merge --apply --backup
```

`update --merge` previews Git's three-way merge for conflicting text files. Applying it saves the incoming bases. Missing ancestors, deleted local files, binary conflicts and overlapping edits stop the entire operation. You cannot combine `--merge` with `--force`.

Ordinary `update` still applies its plan unless you pass `--dry-run`. Add `--backup` to save one inverse patch in `.iex-ui/rollback.json` for an existing installation. The next update with `--backup` that writes changes replaces this patch. Keep the journal and merge cache out of version control. The journal can contain your local source and package metadata.

Existing files keep their local read, write and execute permissions during updates and merges. The CLI stages writes in private temporary directories alongside their destinations. Before committing, it rechecks the reviewed files for changes made while preparing the plan. If a file changed, rerun the preview against the new version. Avoid running two writers against the same project. The check does not lock files against changes during the final rename sequence.

### Restore a saved backup

In a multi-app workspace, use the same `--project` for `update --backup` and `rollback` so the CLI can verify the build configurations before restoring them.

```sh
pnpm exec iex-ui rollback --dry-run
pnpm exec iex-ui rollback --apply
```

`rollback` previews the last saved patch and checks every destination. A later edit or missing file stops the rollback. New POSIX journals also check permissions. Older journals check only content. A dry run checks that an existing journal can be read before replacement.

Applying the patch restores previous files and modes, removes files created by the update and consumes the journal. It covers changes to `package.json`, `iex-ui.lock.json` and the release record when the update wrote them. Restore package manager changes separately. The merge cache and your own application edits are outside the patch.

## Migrate application code

Replace the example paths with existing UTF-8 files. Review the proposed edits before running the second command.

```sh
pnpm exec iex-ui codemod src/page.ts src/page.html --dry-run
pnpm exec iex-ui codemod src/page.ts src/page.html --apply
```

The CLI parses Angular HTML and literal inline templates in TypeScript components, including named and namespace imports of the Angular decorator. It handles the Combobox array binding, selected Calendar, Avatar and Tooltip inputs, native action buttons and a standalone `UiRangeCalendarComponent` import. Dynamic templates, mixed calendar imports, nested controls, conflicting attributes and tooltip trigger targets require review. Invalid UTF-8 or an ambiguous file stops the whole batch before any writes.

Install any new registry items, follow the remaining [contract migrations](migration.md) and compile with strict Angular template checking. A second pass through supported changes prints `No changes.` The separate `migrate` command records an existing installation in the lockfile.

For an [import prefix change](installation-and-contracts.md#move-existing-imports), pass `--from-prefix @ui` to `codemod` with the TypeScript files to migrate. This mode skips template and calendar migrations. The destination comes from `importPrefix` in `iex-ui.config.json`.

## Record a release

Save a record of the installed files and environment, then compare it with the current project.

```sh
pnpm exec iex-ui add button --release
pnpm exec iex-ui release --json
```

Use `--release` with `add`, `update` or `migrate` to record the installed source baselines in `.iex-ui/release.json`. The record contains file hashes, a combined source revision, catalog identity, selected options, a digest of `iex-profile.json`, resolved tool versions and package manager lockfile hashes. Missing tools have a null version. Run the recording command again after installing dependencies to capture their resolved versions. An unknown schema or a source index that disagrees with its recorded revision stops both the preview and the write. Preserve the existing release file and review its origin before replacing it.

`release` compares the record with the current installation. It reports changed or missing files separately from changes to the lockfile baselines, registry, profile and environment. Approved local edits still appear as changed files. A matching report does not install or pin dependencies.

## Install a reviewed snapshot offline

Configure a trusted [mirror of the installed catalog](registry-sources.md#configure-a-remote-source). Replace `@team` with its local alias and `1.2.3` with the release you reviewed.

```sh
pnpm exec iex-ui registry fetch @team@1.2.3 --json
```

Check that the response’s `name` matches `registry` in `iex-ui.lock.json`. The CLI can fetch a different catalog, but it cannot mix catalogs in one installation.

Review the source and save the exact `directory` and `pin` from that response separately from the snapshot. Set `SNAPSHOT` and `PIN` to those approved values. The pin covers the indexes, package metadata and source files. It differs from the catalog revision in the directory name.

```sh
pnpm exec iex-ui add button --snapshot "$SNAPSHOT" --pin "$PIN" --dry-run
pnpm exec iex-ui add button --snapshot "$SNAPSHOT" --pin "$PIN"
pnpm install
```

The CLI verifies the complete snapshot before planning writes, even for a single item. Missing or changed resources stop the installation. Both flags are required on every `add`, `update` or `migrate` that should use this source. Other invocations keep using the CLI's local catalog.

## Build a private CLI archive

Maintainers can [build an isolated CLI for verification](releasing.md#build-a-private-cli-archive). Application upgrades use the [CLI from npm](installation-and-contracts.md#install-from-npm).
