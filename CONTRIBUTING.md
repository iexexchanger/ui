# Working on iEX UI

To use iEX UI in an Angular application, follow the [installation guide](docs/installation-and-contracts.md). The steps below are for contributors who work on the library, CLI or documentation.

## Set up the workspace

Use Node.js 24.15 or later in the 24.x line and pnpm 12.21.0, as specified in [package.json](package.json). Run commands from the repository root.

Each working copy has its own `pnpm-lock.yaml`. If this file is missing, generate it once.

```sh
pnpm install --lockfile-only --ignore-scripts
```

Install the versions recorded in the local lockfile.

```sh
pnpm install --frozen-lockfile
```

Separate working copies can resolve different versions within the declared ranges. If the frozen install fails because package requirements or workspace overrides changed, rerun the lockfile generation command, review the version changes and retry the frozen install. The CLI leaves workspace overrides out of consumer projects.

Run `pnpm audit --prod` to check production dependencies and `pnpm audit` to include build and test tools. Keep the local lockfile, credentials, generated builds and editor settings out of Git.

## Run the gallery and documentation

- Run `pnpm run examples:serve` to try components in the [gallery](http://localhost:4200/).
- Run `pnpm run docs:serve` to check server rendering and hydration on the [documentation site](http://localhost:4300/). Both apps share themes, examples and API data. See the [site guide](apps/docs/README.md) for production checks.

## Test the local CLI

The workspace runner builds the CLI when needed. Check the catalog first.

```sh
pnpm run cli validate
pnpm run cli search button
pnpm run cli view button
```

Use a separate Angular application to test changes to the installer. Replace `../my-app` with the directory containing its `angular.json` and `package.json`. For a workspace with multiple applications, pass `--project web` to both `init` and `add`, replacing `web` with the project name.

Review each preview before running the command without `--dry-run`. The `add` command reads the configuration that `init` writes. Install dependencies in the application after each step using its own package manager. This example uses pnpm.

```sh
pnpm run cli init --cwd ../my-app --dry-run
pnpm run cli init --cwd ../my-app
pnpm --dir ../my-app install
pnpm run cli add button dialog select --cwd ../my-app --save-base --dry-run
pnpm run cli add button dialog select --cwd ../my-app --save-base
pnpm --dir ../my-app install
```

If pnpm reports `ERR_PNPM_IGNORED_BUILDS`, run `pnpm ignored-builds` in the application directory. Review the packages, use [`pnpm approve-builds`](https://pnpm.io/cli/approve-builds) for scripts you trust and rerun `pnpm install --frozen-lockfile` with the updated lockfile.

For changes to the standalone validators, run `pnpm run schema:build`. To check both package guides and their npm contents, run `pnpm exec vitest run tools/npm-packages.spec.mjs`.

## Rebuild the registry

After changing installable files, regenerate the catalog from the repository root and run both checks. The generator owns the JSON files in [the catalog](registry/README.md#read-a-registry-manifest).

```sh
pnpm run registry:build
pnpm run registry:check
pnpm run registry:validate
```

The `registry:check` script compares the expected output with the files on disk without writing changes. The `registry:validate` script checks configuration, indexes, and source files. It also verifies that each item can resolve its imports from its own files and declared dependencies.

### Export a static catalog

Write the [static catalog](registry/README.md#export-a-static-catalog) to a separate directory, then check the result. Both commands run locally. For a versioned export, [stage a release](docs/releasing.md).

```sh
pnpm run registry:export --output dist/registry-export
pnpm run registry:export --output dist/registry-export --check
```

## Verify a change

1. Reproduce the issue in a focused test. Use a component test for behavior and a browser test for focus, layout or hydration.
2. Change the source under [packages/ui](packages/ui) or the corresponding workspace package. Keep component imports granular. Check keyboard navigation, both color schemes, right-to-left layout and narrow screens when relevant.
3. Run `pnpm run docs:build` and [rebuild and validate the registry](#rebuild-the-registry) for changes that affect the reference or the installation plan. Review the generated diff and run `pnpm run api:diff`. Update the API snapshot only after reviewing the intended changes.
4. Run `pnpm run changelog:review` and describe user-visible changes in the [changelog](apps/app/src/app/demo/changelog/entries.ts). Keep existing entry IDs stable. Run `pnpm run changelog:check`.
5. Run `pnpm run verify` and the relevant Playwright tests for browser changes. Check isolated installation with `pnpm run consumers:verify --items button --layouts single,aliases,multi`, replacing `button` with the affected item.

For the [full verification suite](docs/quality.md), run `pnpm run verify:all` followed by `pnpm run docs:verify`.

Report security concerns through the [private reporting process](SECURITY.md).
