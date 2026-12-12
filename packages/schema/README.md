# iEX UI schemas

The CLI, demo application, and verification tools share TypeScript types and runtime validators. The CLI reads JSON from application directories, so it must validate those values before using them as typed configuration.

## Build the package

Use Node.js 24 and pnpm 12.21.0. Run these commands from the workspace root. The first command creates a local lockfile for a fresh checkout.

```bash
pnpm install --lockfile-only --ignore-scripts
pnpm install --frozen-lockfile
pnpm run schema:build
```

## Use the schemas

Editors can read the JSON Schema files directly from the repository without building this package.

- `registry/schema/iex-registry.schema.json` describes the registry manifest.
- `registry/schema/iex-ui-config.schema.json` describes the application configuration.

Use `validateIexUiConfig(value)` or `validateIexUiRegistry(value)` to collect validation errors. Both return `{ ok, errors }` so callers can display all issues at once.

Use `asIexUiConfig(value)` or `asIexUiRegistry(value)` when a valid object is required. Each returns the validated object with its public TypeScript type or throws an error containing the validation messages.
