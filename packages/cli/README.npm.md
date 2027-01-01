# iEX UI CLI

Install editable Angular components styled with Tailwind CSS v4. The CLI includes the catalog, shared styles, templates, examples and a local MCP server. You choose which components to copy into your application.

## Quick start

Use Node.js 24.15 or later in the 24.x line and a [compatible Angular workspace](https://github.com/iexexchanger/ui/blob/2.x/docs/installation-and-contracts.md). Check that you have permission to copy and modify the code. Run the commands from the directory containing `angular.json`.

Choose your package manager. Review each preview before applying it. Omit `--preset graphite` to keep an existing palette.

### npm

```sh
npm install --save-dev @iexexchanger/ui-cli
npm exec -- iex-ui init --preset graphite --dry-run
npm exec -- iex-ui init --preset graphite
npm install
npm exec -- iex-ui add button dialog select --save-base --dry-run
npm exec -- iex-ui add button dialog select --save-base
npm install
```

### pnpm

```sh
pnpm add -D @iexexchanger/ui-cli
pnpm exec iex-ui init --preset graphite --dry-run
pnpm exec iex-ui init --preset graphite
pnpm install
pnpm exec iex-ui add button dialog select --save-base --dry-run
pnpm exec iex-ui add button dialog select --save-base
pnpm install
```

## Use Button

Import the component from the source files in your app. With the default import prefix, use the following entry point.

```ts
import { UiButtonComponent } from '@ui/components/button';
```

Add `UiButtonComponent` to your component's `imports` and use `<button uiButton type="button">Save</button>` in the template.

## Run once with npx

To add Alert without saving the CLI as a development dependency, run these commands in an npm project. Skip the first two commands if you already initialized iEX UI.

```sh
npx @iexexchanger/ui-cli@latest init
npm install
npx @iexexchanger/ui-cli@latest add alert
npm install
```

## Add components and review updates

Run `npm exec -- iex-ui add attachment --save-base` to add more controls, then run `npm install`. For pnpm, replace `npm exec -- iex-ui` with `pnpm exec iex-ui` and finish with `pnpm install`.

The CLI includes shared dependencies once. The `--save-base` flag keeps the original sources for [reviewing updates](https://github.com/iexexchanger/ui/blob/2.x/docs/cli-upgrades.md#review-a-merge-and-undo-an-update).

Upgrading the CLI changes the catalog. Preview changes to your installed components with `npm exec -- iex-ui update --dry-run`.

## Coding assistants

[Configure MCP](https://github.com/iexexchanger/ui/blob/2.x/docs/assistant.md) to search the local catalog, inspect your project and preview installations without writing files. Run `npm exec -- iex-ui skill` to print the optional Markdown instructions.

## License

© 2027 [iEXExchanger](https://iexexchanger.com/). All rights reserved. [Terms](https://github.com/iexexchanger/ui#license) · [Third-party notices](https://github.com/iexexchanger/ui/blob/2.x/THIRD_PARTY_NOTICES.md).
