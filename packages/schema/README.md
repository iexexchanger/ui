# iEX UI schemas

The CLI, demo application, and verification tools share TypeScript types and runtime validators. The CLI reads JSON from application directories, so it must validate those values before using them as typed configuration.

## Install from npm

Use the standalone package for configuration tools, registry validation and [design profiles](../../docs/portable-themes.md#extend-one-brand). If you only need to install components, the [CLI](../../docs/installation-and-contracts.md#choose-a-package) includes its own validators.

```sh
npm install --save-dev --save-exact @iexexchanger/ui-schema@2.0.0
```

With pnpm, use `pnpm add -D -E @iexexchanger/ui-schema@2.0.0`. See the [package README](README.npm.md#validate-project-settings) for an example using the ESM entry point and TypeScript declarations.

## Use the schemas

Editors and build tools can resolve the JSON Schemas using the public package paths. In a source checkout, the corresponding files are available before you build the package.

| Document | Package path | Source file |
| --- | --- | --- |
| Application configuration | `@iexexchanger/ui-schema/config.schema.json` | [iex-ui-config.schema.json](../../registry/schema/iex-ui-config.schema.json) |
| Registry manifest | `@iexexchanger/ui-schema/registry.schema.json` | [iex-registry.schema.json](../../registry/schema/iex-registry.schema.json) |

Use `validateIexUiConfig(value)` or `validateIexUiRegistry(value)` to collect validation errors. Both return `{ ok, errors }` so callers can display all issues at once.

Use `asIexUiConfig(value)` or `asIexUiRegistry(value)` when a valid object is required. Each returns the validated object with its public TypeScript type or throws an error containing the validation messages.

## Build the package

Use Node.js 24.15 or later in the 24.x line and pnpm 12.21.0. Run these commands from the workspace root. The first command creates a local lockfile for a fresh checkout.

```bash
pnpm install --lockfile-only --ignore-scripts
pnpm install --frozen-lockfile
pnpm run schema:build
```
