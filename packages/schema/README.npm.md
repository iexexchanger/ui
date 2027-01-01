# @iexexchanger/ui-schema

Validate iEX UI configuration files and registry manifests in a build script, editor or custom tool. The package provides runtime validators, TypeScript types and JSON Schemas. It uses ES modules and has no runtime dependencies.

**Adding components to an Angular app?** Use [@iexexchanger/ui-cli](https://www.npmjs.com/package/@iexexchanger/ui-cli). The CLI already includes these validators.

## Installation

Use one of these commands to add the package to your development dependencies. If your application imports it at runtime, omit `--save-dev` or `-D`.

**npm**

```sh
npm install --save-dev @iexexchanger/ui-schema
```

**pnpm**

```sh
pnpm add -D @iexexchanger/ui-schema
```

## Check a project configuration

Save this example as `check-ui.mjs` next to the `iex-ui.config.json` created by [iEX UI setup](https://ui.iexexchanger.com/docs/installation).

```js
import { readFileSync } from 'node:fs';
import { validateIexUiConfig } from '@iexexchanger/ui-schema';

const file = new URL('./iex-ui.config.json', import.meta.url);
const config = JSON.parse(readFileSync(file, 'utf8'));
const result = validateIexUiConfig(config);

if (result.ok) {
    console.log('Valid iEX UI configuration');
} else {
    console.error(result.errors.join('\n'));
    process.exitCode = 1;
}
```

```sh
node check-ui.mjs
```

A valid configuration prints `Valid iEX UI configuration`. If a setting is invalid, the script prints each error and exits with code 1 so a CI job can stop. For example, `"icons": "custom"` produces the following message.

```text
config.icons must be lucide, fontawesome, both or none
```

## API

Pass parsed JSON to these functions. The validators return all issues together. The typed helpers throw an error if validation fails.

| Export                  | Input                           | Result                    |
| ----------------------- | ------------------------------- | ------------------------- |
| `validateIexUiConfig`   | Parsed `iex-ui.config.json`     | `{ ok, errors }`          |
| `asIexUiConfig`         | Parsed project settings         | `IexUiConfig` or throws   |
| `validateIexUiRegistry` | Parsed native registry manifest | `{ ok, errors }`          |
| `asIexUiRegistry`       | Parsed native registry manifest | `IexUiRegistry` or throws |

The registry functions accept the [native manifest](https://github.com/iexexchanger/ui/blob/2.x/registry/registry.json). The [static catalog](https://ui.iexexchanger.com/r/registry.json) uses a different format for external registry clients.

## Use a typed configuration

Place this TypeScript module next to your configuration file.

```ts
import { readFileSync } from 'node:fs';
import { asIexUiConfig } from '@iexexchanger/ui-schema';

const file = new URL('./iex-ui.config.json', import.meta.url);
const input: unknown = JSON.parse(readFileSync(file, 'utf8'));
const config = asIexUiConfig(input);

console.log(config.aliases.components);
```

With the default layout, this prints `src/ui/components`. Both `asIexUiConfig` and `asIexUiRegistry` throw if validation fails.

## JSON Schemas for editors

The CLI sets a local `$schema` reference during initialization. Keep it in CLI-managed projects. For custom tools, resolve these files from the installed package.

| Document                 | Package export                                 |
| ------------------------ | ---------------------------------------------- |
| Project configuration    | `@iexexchanger/ui-schema/config.schema.json`   |
| Native registry manifest | `@iexexchanger/ui-schema/registry.schema.json` |

The [design profiles and tokens guide](https://github.com/iexexchanger/ui/blob/2.x/docs/portable-themes.md) covers `designProfile`, `toDesignTokens` and `fromDesignTokens`.

[Registry guide](https://ui.iexexchanger.com/docs/registry) · [Angular setup](https://ui.iexexchanger.com/docs/installation) · [Source](https://github.com/iexexchanger/ui)

## License

© 2027 [iEXExchanger](https://iexexchanger.com/). All rights reserved. Check the [license](https://github.com/iexexchanger/ui/blob/2.x/LICENSE) before copying, modifying or distributing code.
