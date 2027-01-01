# Verify an installed CLI archive

Use this check before distributing a CLI archive. The verifier runs the actual installed `iex-ui` binary, initializes new Angular projects and builds the installed components. It needs Node.js 24, the [repository toolchain](installation-and-contracts.md), npm, pnpm, Git, tar, Playwright Chromium and access to the dependency registry or a populated package cache. Use only trusted archives. The test executes the packaged CLI and application code.

## Check the current checkout

```sh
pnpm run archive:verify
```

This builds the CLI, stages its private package in a temporary directory and creates an npm tarball. The verifier records the result on standard output. Both the package and the projects are removed on completion. Nothing is published.

## Check the public npm packages

Follow [the npm release steps](releasing.md#prepare-the-npm-packages) to stage both archives.
Run `pnpm run npm:verify --directory dist/npm/2.0.0` to install them separately, exercise
the CLI, check all local MCP tools and verify ESM, TypeScript and JSON Schema imports.
With a staged `release.json`, the verifier checks the archive hashes and the full directory
digest before installing either file. You can also check a fresh directory named after
the version containing just the two tarballs downloaded from npm. Compare the reported
hashes with the original release record.

Use `--public --archive <cli.tgz>` for the Angular and browser checks below. Without
`--public` the verifier expects a private CLI. For upgrades, `--previous` accepts either
package name. Use a separate report for each run.

## Check a staged release

Use the actual release archive to bind the result to the bytes a consumer will install. For example, to verify a candidate for version 1.1.0 against a previous stable version of 1.0.0, run the following command from the repository root.

```sh
pnpm run archive:verify \
    --archive dist/releases/1.1.0/iex-ui-1.1.0.tgz \
    --previous dist/releases/1.0.0/iex-ui-1.0.0.tgz \
    --report dist/verification/archive-1.1.0.json
```

Omit `--previous` for the first release. With no earlier artifact the verifier exercises a change to the icon configuration within the candidate version. It records `previousSha256` as `null`. When supplied, the previous archive must have different bytes. Its installed CLI creates the initial project and the candidate CLI updates that project.

Choose a fresh report path. The verifier writes a successful result only after all checks pass, refuses to overwrite existing evidence, and rechecks the archive digests before writing. Keep the report with the matching source verification evidence. If the checks fail, address the cause and rerun them before promotion.

## What the tests cover

| Consumer | Installation | Browser flow |
| --- | --- | --- |
| npm | One Angular app using the packaged template and default aliases | 1280 px |
| pnpm | Two Angular apps with separate brand styles, custom aliases and shared components | 1280 px and 320 px |
| Upgrade fixture | Previous CLI when supplied, otherwise the same release | File comparisons before and after merge, conflict and rollback |

The browser builds use the Angular toolchain versions from the publisher lockfile. The apps have separate dependency trees outside the checkout. Each CLI installation preview leaves the project unchanged. A second installation of Button, Dialog and Select must preserve the file contents. The verifier checks the resulting files and lock against the catalog embedded in the package.

Each app is prerendered with Angular hydration metadata. Chromium checks the app's brand and reuses the server button. Pressing Enter opens the dialog. Selecting Euro in the nested picker keeps the dialog open. Escape closes the dialog and returns focus to its trigger. Page errors and console warnings or errors fail the run.

The upgrade fixture saves the original bases, adjusts a Select indicator's positioning and switches from Lucide to the built-in indicators. The candidate must preserve that local style while updating the icon import. The test verifies previews, rollback and rejection of an overlapping change without partial writes. Rollback retains the downloaded merge bases. The CLI does not undo package manager operations. See [CLI upgrades](cli-upgrades.md) for the backup scope.

This targeted check complements the [full release suite](quality.md#release-verification). It covers a production prerender and hydration in Chromium with reduced motion. Run the separate verification suite for request-time SSR, the full registry matrix, browser coverage and performance budgets.
