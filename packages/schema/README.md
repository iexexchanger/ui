# iEX UI schemas

Use `@iexexchanger/ui-schema` to validate application settings and registry manifests in editors, build scripts and other tools. The package includes an ESM entry point, TypeScript declarations and JSON Schemas. To install components, use the [iEX UI CLI](../cli/README.md). It already includes the validators.

## Install from npm

Add the package to your development dependencies with the package manager your project uses.

### npm

```sh
npm install --save-dev @iexexchanger/ui-schema
```

### pnpm

```sh
pnpm add -D @iexexchanger/ui-schema
```

## Validate application settings

Run this TypeScript example in the directory containing `iex-ui.config.json`. The validator reports all configuration errors together.

```ts
import { readFileSync } from 'node:fs';
import { validateIexUiConfig } from '@iexexchanger/ui-schema';

const config: unknown = JSON.parse(readFileSync('iex-ui.config.json', 'utf8'));
const result = validateIexUiConfig(config);

if (!result.ok) {
    throw new Error(result.errors.join('\n'));
}
```

For a [native registry manifest](../../registry/registry.json), use `validateIexUiRegistry(value)`. Both validators return `{ ok, errors }`. To read a typed value directly, use `asIexUiConfig(value)` or `asIexUiRegistry(value)`. Each throws an error with the validation messages if the input is invalid.

## Configure an editor

The CLI writes a local schema reference when you initialize an application. Keep that reference for CLI-managed projects. Other tools can resolve the following paths from the installed package.

| Document                                                                     | Package path                                   |
| ---------------------------------------------------------------------------- | ---------------------------------------------- |
| [Application configuration](../../registry/schema/iex-ui-config.schema.json) | `@iexexchanger/ui-schema/config.schema.json`   |
| [Registry manifest](../../registry/schema/iex-registry.schema.json)          | `@iexexchanger/ui-schema/registry.schema.json` |

[Portable design profiles and tokens](../../docs/portable-themes.md) · [Documentation](../../docs/README.md) · [Contribute to the schemas](../../CONTRIBUTING.md)
