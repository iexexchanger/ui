# iEX UI CLI

Install editable Angular components styled with Tailwind CSS v4. The CLI includes the catalog, shared styles, templates, examples and a local MCP server. You choose which components to copy into your application.

## Quick start

Use Node.js 24.15 or later in the 24.x line and a [compatible Angular workspace](https://github.com/iexexchanger/ui/blob/2.x/docs/installation-and-contracts.md). Check that you have permission to copy and modify the code. Run the commands from the directory containing `angular.json`.

```sh
npm install --save-dev --save-exact @iexexchanger/ui-cli@{{version}}
npm exec -- iex-ui init --preset graphite --dry-run
npm exec -- iex-ui init --preset graphite
npm exec -- iex-ui add button --save-base --dry-run
npm exec -- iex-ui add button --save-base
npm install
```

Review each preview before applying it. Omit `--preset graphite` to keep an existing palette. If your team supplies a verified local archive, replace the first command with `npm install --save-dev ./iexexchanger-ui-cli-{{version}}.tgz`.

Import the component from the source files in your app. With the default import prefix, use the following entry point.

```ts
import { UiButtonComponent } from '@ui/components/button';
```

Add `UiButtonComponent` to your component's `imports` and use `<button uiButton type="button">Save</button>` in the template.

## Add components and review updates

Run `npm exec -- iex-ui add dialog select --save-base` to add more controls, then run `npm install`. The CLI includes shared dependencies once. The `--save-base` flag keeps the original sources for [reviewing updates](https://github.com/iexexchanger/ui/blob/2.x/docs/cli-upgrades.md#review-a-merge-and-undo-an-update).

Upgrading the CLI changes the catalog. Preview changes to your installed components with `npm exec -- iex-ui update --dry-run`.

## Coding assistants

[Configure MCP](https://github.com/iexexchanger/ui/blob/2.x/docs/assistant.md) to search the local catalog, inspect your project and preview installations without writing files. Run `npm exec -- iex-ui skill` to print the optional Markdown instructions.

## License

© 2027 [iEXExchanger](https://iexexchanger.com/). All rights reserved. [Terms](https://github.com/iexexchanger/ui#license) · [Third-party notices](https://github.com/iexexchanger/ui/blob/2.x/THIRD_PARTY_NOTICES.md).
