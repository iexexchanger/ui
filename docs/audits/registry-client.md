# Static registry interoperability with shadcn

The comparison covered the native iEX installer and shadcn 4.24.1. For Button, Dialog
and Select, the installed source files matched byte for byte. The iEX CLI adopted the
files and reported no changes on a repeat update preview.

Use the [static registry export](../../registry/README.md#export-a-static-catalog) to browse
Angular components through the [shadcn CLI](https://ui.shadcn.com/docs/cli) or its
[MCP server](https://ui.shadcn.com/docs/registry/mcp). The iEX CLI prepares the Angular
workspace, installs foundation styles and tracks files for updates. These steps use
the installed `iex-ui` binary in the Angular project. With npm, replace
`pnpm exec iex-ui` with `npm exec -- iex-ui` and use `npm install` for dependencies.

## Configure the workspace

Follow the [Angular setup guide](../installation-and-contracts.md) first. Pick a trusted
static export matching the release used by your iEX CLI. Use the public registry below or the URL of
your own verified export. Quote the literal `{name}` placeholder.

```sh
REGISTRY='https://ui.iexexchanger.com/r/{name}.json'
pnpm exec iex-ui registry connect "$REGISTRY" --dry-run
pnpm exec iex-ui registry connect "$REGISTRY" --apply
pnpm exec iex-ui registry connect "$REGISTRY" --json
```

The default is a preview. Review the workspace changes before using `--apply`. Pass
`--project web` on each invocation when the Angular workspace has multiple applications.
The command accepts HTTPS addresses and allows plain HTTP for loopback previews on
`localhost`, `127.0.0.1` and `[::1]`. It never fetches the URL. Keep credentials, query
parameters and fragments out of the pattern.

- `components.json` receives the `@iex-ui` registry and shadcn aliases derived from
  `importPrefix`. Other registry entries and custom settings stay in place. The file
  must contain valid JSON with unique keys.
- The root `tsconfig.json` receives the same aliases as the selected Angular application.
  shadcn resolves imports at this workspace boundary. Applications inheriting root paths
  may see the new mappings. Review their builds too. Existing JSONC comments survive.
- A conflicting namespace, path, alias or stylesheet stops the entire operation.
  Resolve the conflict in your project and preview again. The command leaves
  `iex-ui.config.json` and its native snapshot sources unchanged.

The JSON result reports `applied`, changed `files`, `registry`, managed `aliases`, `importPrefix`,
`pinnedAngular` and `discoveryOnly`. A second preview after a successful apply should
report an empty file list. A preview does not establish that the remote catalog is
reachable. To browse the catalog with an assistant, follow the [MCP setup](#discover-a-static-catalog-through-shadcn).

## Choose the installer

The standard export targets `src/ui` and uses the default assets. When
`discoveryOnly` is true, browse with shadcn and install through the iEX CLI to honor
custom source paths, Lucide opt-out, disabled natural date parsing or Angular version
pins. This includes the shared `angular-workspace` template. A custom import prefix
alone leaves the installation targets unchanged.

Review the Angular declarations listed under `pinnedAngular`. The external installer
asks npm to resolve the catalog's ranges, which can upgrade only part of a pinned
framework. For example, an exact `@angular/platform-browser@22.2.6` conflicted with
`@angular/common@22.3.4` in the pilot. Keep the pinned versions and use the native
installer to avoid the conflicting peer requirements.

```sh
pnpm dlx shadcn@4.24.1 view @iex-ui/button
pnpm exec iex-ui add button dialog select --dry-run
pnpm exec iex-ui add button dialog select --save-base
pnpm install
```

For a fresh application using the standard export, you can instead install via shadcn.
Check its file list and dependency changes before applying. If the destination already
contains managed files, use `iex-ui update --dry-run` to review them.

```sh
pnpm dlx shadcn@4.24.1 add @iex-ui/button @iex-ui/dialog @iex-ui/select --dry-run
pnpm dlx shadcn@4.24.1 add @iex-ui/button @iex-ui/dialog @iex-ui/select
pnpm exec iex-ui migrate button dialog select --save-base --dry-run
pnpm exec iex-ui migrate button dialog select --save-base
pnpm exec iex-ui update --dry-run
pnpm run build
```

Run migration before customizing the imported files. It adopts exact matches and saves
the original sources for [three-way merges](../cli-upgrades.md#review-a-merge-and-undo-an-update).
If the files differ, inspect the registry version and local edits first. Keep iEX UI
as the sole updater after adoption. Application-owned blocks and examples stay in your
project and need separate review.

## Discover a static catalog through shadcn

The [shadcn MCP server](https://ui.shadcn.com/docs/registry/mcp) can browse an exported
catalog, including the TypeScript and template files of published examples. Configure the
[`@iex-ui` namespace](#configure-the-workspace) in `components.json` first. Start the shadcn server from
that workspace. This command shows the version used for the local interoperability check.

```sh
pnpm --silent dlx shadcn@4.24.1 mcp
```

Ask the client to list items in `@iex-ui`, search for `button`, inspect `@iex-ui/button`
and retrieve the `button-demo` example. Some clients label the TypeScript code fence as
TSX. The displayed component uses Angular. The server requests the configured index and
item URLs, so make sure the static host serves `r/registry.json` even with search and paging
parameters. Use the local iEX UI tools for application-specific dependency previews and
comparison with `iex-ui.lock.json`.

## Compatibility checks

Run the comparison from the library checkout.

```sh
SHADCN_TELEMETRY_DISABLED=1 pnpm run registry:verify-client --client shadcn@4.24.1
```

This opt-in check uses the package manager to obtain shadcn 4.24.1 and the temporary
application's dependencies. It serves the current static export only on a loopback
port. It checks the advisory for pinned versions, runs discovery and a read-only preview,
installs three families in a fresh project with Angular version ranges, compares every UI
file to a native installation, adopts the files, checks the update plan and compiles a
production build. Both consumers and the export are removed on exit.

The local pilot used shadcn 4.24.1 and an Angular 22.3.4 application with default paths.
It installed Button, Dialog and Select through shadcn, adopted the files, checked for
unexpected updates and built a production bundle. Chromium exercised keyboard opening,
selection in the nested overlay, dismissal and focus return at 320 and 1280 CSS pixels.
Test other families and custom projects before relying on them in a release.
