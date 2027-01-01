# Review and reproduce CLI upgrades

Run these commands from your [initialized Angular workspace](installation-and-contracts.md#install-from-npm) with `@iexexchanger/ui-cli` installed. For npm, replace `pnpm exec iex-ui` with `npm exec -- iex-ui`.

To use a [source checkout](installation-and-contracts.md#install-your-first-components), run `pnpm run cli` from the repository root and append `--cwd ../client-app` to target your application. Paths passed to `codemod` and `--snapshot` are relative to the selected directory.

## Find affected components

```sh
pnpm exec iex-ui impact utils --json
pnpm exec iex-ui impact button --json
pnpm exec iex-ui inventory --json
```

`impact` follows the published catalog. Each entry in `affected` gives one shortest route from a dependent to your chosen item. Each entry in `packages` starts with that item and ends at the registry item declaring the external package.

`inventory` checks the installation against static imports, re-exports, literal dynamic imports, Angular selectors and transitive dependencies. It scans application TypeScript and HTML, including inline templates on both `@Component` and namespace imports such as `@ng.Component`. It follows type queries and resolves emitted `.js` import paths back to managed TypeScript sources. It skips managed files, hidden directories and common build outputs. Use the same catalog revision as your installation.

Treat `unused` as a review list. The scanner understands relative imports and the configured iEX UI aliases. Custom aliases, generated code, stylesheets and references in other projects can escape detection. Unresolved dynamic imports or templates move unconfirmed items to `uncertain`. The report lists the corresponding files under `unresolvedFiles`. The command never deletes anything.

## Review a merge and undo an update

Save the original files when you install Button. Skip this step if you already installed it with `--save-base`.

```sh
pnpm exec iex-ui add button --save-base
```

When you upgrade, [install the target CLI version](installation-and-contracts.md#install-from-npm) and preview the merge. Review the changes before applying them.

```sh
pnpm exec iex-ui update button --merge
pnpm exec iex-ui update button --merge --apply --backup
```

If you need to undo the update, preview the saved patch before restoring files.

```sh
pnpm exec iex-ui rollback --dry-run
pnpm exec iex-ui rollback --apply
```

Use `--save-base` while the catalog still matches the version you installed. It saves the original source in a content-addressed directory under `.iex-ui/bases/`. You can also use it with `migrate` or `update`. The lockfile records publisher hashes, so local edits remain visible after a successful merge.

`update --merge` shows a preview. It uses Git's three-way file merge for conflicting text files and saves the incoming bases on application. Missing ancestors, deleted local files, binary conflicts and overlapping edits stop the entire operation. Review the patch before adding `--apply`. Run the same command against the same catalog and working tree. Each invocation computes the patch again. You cannot combine `--merge` with `--force`.

Ordinary `update` still applies its plan unless you pass `--dry-run`. Add `--backup` to save one inverse patch in `.iex-ui/rollback.json` for an existing installation. The next update with `--backup` that writes changes replaces this patch. Keep the journal and merge cache out of version control. The journal can contain your local source and package metadata.

`rollback` previews the last saved patch. It checks every recorded destination before restoring anything. A later edit or missing destination stops the whole rollback. New POSIX journals check permission changes too. Older journals retain their content-only check. A dry run also checks that an existing journal can be read before it is replaced. Applying the patch restores previous files and modes, removes files created by that update and consumes the journal. It covers changes to `package.json`, `iex-ui.lock.json` and the release record when the update wrote them. Package manager operations, the merge cache and application edits are outside the patch.

Existing files keep their local read, write and execute permissions during updates and merges. The CLI stages writes in private temporary directories alongside their destinations. Before committing, it rechecks the reviewed files for changes made while preparing the plan. If a file changed, rerun the preview against the new version. Avoid running two writers against the same project. The check does not lock files against changes during the final rename sequence.

## Migrate application code

```sh
pnpm exec iex-ui codemod src/page.ts src/page.html --dry-run
pnpm exec iex-ui codemod src/page.ts src/page.html --apply
```

Pass existing UTF-8 application files. Invalid UTF-8 stops the batch before any file is rewritten. The CLI parses Angular HTML and literal inline templates in TypeScript components, including named and namespace imports of the Angular decorator. It handles the Combobox array binding, selected Calendar, Avatar and Tooltip inputs, native action buttons and a standalone `UiRangeCalendarComponent` import. Dynamic templates, mixed calendar imports, nested controls, conflicting attributes and tooltip trigger targets require review. An ambiguous file stops the whole batch.

Inspect the diff before applying it. Install any new registry items, follow the remaining [contract migrations](migration.md) and compile with strict Angular template checking. A second pass through supported changes prints `No changes.` The separate `migrate` command records an existing installation in the lockfile.

For an [import prefix change](installation-and-contracts.md#move-existing-imports), pass `--from-prefix @ui` to `codemod` with the TypeScript files to migrate. This mode skips template and calendar migrations. The destination comes from `importPrefix` in `iex-ui.config.json`. In a multi-app workspace, use the same `--project` for `update --backup` and `rollback` so the CLI can verify the build configurations before restoring them.

## Record a release

```sh
pnpm exec iex-ui add button --release
pnpm exec iex-ui release --json
```

Use `--release` with `add`, `update` or `migrate` to record the installed source baselines in `.iex-ui/release.json`. The record contains file hashes, a combined source revision, catalog identity, selected options, a digest of `iex-profile.json`, resolved tool versions and package manager lockfile hashes. Missing tools have a null version. Run the recording command again after installing dependencies to capture their resolved versions. An unknown schema or a source index that disagrees with its recorded revision stops both the preview and the write. Preserve the existing release file and review its origin before replacing it.

`release` compares the record with the current installation. It reports changed or missing files separately from changes to the lockfile baselines, registry, profile and environment. Approved local edits still appear as changed files. A matching report does not install or pin dependencies.

## Install a reviewed snapshot offline

Configure a trusted [registry source](registry-sources.md) and fetch it once.

```sh
pnpm exec iex-ui registry fetch @team@1.2.3 --json
```

Review the source and save the exact `directory` and `pin` from that response separately from the snapshot. Set `SNAPSHOT` and `PIN` to those approved values. The pin covers the indexes, package metadata and source files. It differs from the catalog revision in the directory name.

```sh
pnpm exec iex-ui add button --snapshot "$SNAPSHOT" --pin "$PIN" --dry-run
pnpm exec iex-ui add button --snapshot "$SNAPSHOT" --pin "$PIN"
```

The CLI verifies the complete snapshot before planning writes, even for a single item. Missing or changed resources stop the installation. Both flags are required on every `add`, `update` or `migrate` that should use this source. Other invocations keep using the CLI's local catalog.

## Build a private CLI archive

For a distributable candidate, follow [Stage a release](releasing.md). Use [archive verification](archive-verification.md) to exercise the actual package in separate applications. For a single local build, run the following commands in the iEX UI checkout.

```sh
pnpm run cli:build
pnpm run cli pack dist/private-cli --dry-run
pnpm run cli pack dist/private-cli
cd dist/private-cli
npm pack --ignore-scripts
```

Choose a new directory. If the directory appears during preparation, the CLI stops before writing the package. The checkout command verifies the source hashes and packages the compiled CLI, schema, templates and exact catalog. The staged manifest records the catalog revision in `iexRegistryRevision` and pins direct runtime dependency versions. The package stays private. No command publishes it.

Install the local archive as a development dependency with your project's package manager. Run the installed `iex-ui` binary in an Angular project using `init --template angular-app` or `init --template angular-workspace`, followed by `add button`. Use `--dry-run` first for both operations. Run the project's package manager after adding components to install any new dependencies.

To label an individual test archive, add `--version 0.2.0-rc.1` to both `pack` commands. Use a canonical version without a leading v, range or build metadata. This sets the version on the staged CLI, its bundled registry and catalog package metadata. It leaves the source checkout alone. The archive also includes component Markdown for [local assistant tools](assistant.md).
