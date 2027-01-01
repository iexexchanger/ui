# iEX UI Schema

Validate project settings and registry manifests, build design profiles and exchange design tokens. This ESM package includes TypeScript declarations and JSON Schemas. The [iEX UI CLI](https://github.com/iexexchanger/ui/blob/2.x/docs/installation-and-contracts.md#choose-a-package) already includes its own validators.

## Install

For tooling and build scripts, install the package as a development dependency.

```sh
npm install --save-dev --save-exact @iexexchanger/ui-schema@{{version}}
```

For a verified local archive, use `npm install --save-dev ./iexexchanger-ui-schema-{{version}}.tgz` instead.

## Validate project settings

Run this example from the directory containing `iex-ui.config.json`.

```ts
import { readFileSync } from 'node:fs';
import { validateIexUiConfig } from '@iexexchanger/ui-schema';

const config: unknown = JSON.parse(readFileSync('iex-ui.config.json', 'utf8'));
const result = validateIexUiConfig(config);
if (!result.ok) {
    throw new Error(result.errors.join('\n'));
}
```

Use `validateIexUiRegistry` for a native registry manifest. If you need a typed value, use `asIexUiConfig` or `asIexUiRegistry`. Both throw on invalid input.

## Editor schemas

Resolve the JSON files from the installed package using these public paths.

| File | Package path |
| --- | --- |
| `iex-ui.config.json` | `@iexexchanger/ui-schema/config.schema.json` |
| Native `registry/registry.json` | `@iexexchanger/ui-schema/registry.schema.json` |

The CLI writes a local schema reference during initialization. Keep that reference in applications managed by the CLI. Use the runtime validators for additional checks when reading external data.

See [portable design profiles](https://github.com/iexexchanger/ui/blob/2.x/docs/portable-themes.md) for theme inheritance, CSS export and token conversion.

## License

© 2027 [iEXExchanger](https://iexexchanger.com/). All rights reserved. Check the [repository terms](https://github.com/iexexchanger/ui#license) before copying, modifying or distributing this code.
