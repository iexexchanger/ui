# @iexexchanger/ui-cli

Add editable [iEX UI components](https://ui.iexexchanger.com/components) to an Angular application. The CLI copies the source files into your project, configures Tailwind CSS v4 and records what it installed. You can style the components and review future updates in Git.

The CLI includes the component catalog, configuration checks and a local MCP server. No separate schema package is required.

## Add your first component

Use Node.js 24.15 or later in the 24.x line and a [compatible Angular workspace](https://ui.iexexchanger.com/docs/installation). Open the directory containing `angular.json` and choose one package manager. Skip `init` if you already have `iex-ui.config.json`.

**npm**

```sh
npx @iexexchanger/ui-cli@latest init
npx @iexexchanger/ui-cli@latest add alert
npm install
```

**pnpm**

```sh
pnpm dlx @iexexchanger/ui-cli@latest init
pnpm dlx @iexexchanger/ui-cli@latest add alert
pnpm install
```

`init` sets up styles and import paths. `add alert` copies [Alert](https://ui.iexexchanger.com/components/alert) and its dependencies. The last command installs the packages added to `package.json`.

If pnpm reports `ERR_PNPM_IGNORED_BUILDS`, review the scripts with `pnpm ignored-builds`. Use [`pnpm approve-builds`](https://pnpm.io/cli/approve-builds) for packages you trust, then run `pnpm install` again.

## Use Alert in Angular

With the default configuration, the files are in `src/ui/components/alert`. Import them from your application using the `@ui` alias.

```ts
import { Component } from '@angular/core';
import { UiAlertComponent, UiAlertTitleComponent } from '@ui/components/alert';

@Component({
    selector: 'app-save-status',
    imports: [UiAlertComponent, UiAlertTitleComponent],
    template: `
        <ui-alert role="status">
            <ui-alert-title>Changes saved</ui-alert-title>
        </ui-alert>
    `,
})
export class SaveStatusComponent {}
```

Import `SaveStatusComponent` into the page that displays the confirmation and place `<app-save-status />` in its template. You should see **Changes saved**.

## Commands

Run any command with `npx @iexexchanger/ui-cli@latest`. For example, preview the files and dependencies for a dialog before adding it.

```sh
npx @iexexchanger/ui-cli@latest add dialog --dry-run
```

| Command                  | When to use it                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `init`                   | Configure an Angular project. In a multi-app workspace, pass `--project web` to both `init` and `add`, using your app's name. |
| `search dialog`          | Find components in the bundled catalog.                                                                                       |
| `view dialog`            | Inspect the source files and dependencies for Dialog.                                                                         |
| `add dialog --save-base` | Install Dialog and keep the original files for future merges. Run your package manager's install command afterwards.          |
| `status`                 | Check which installed files you have edited.                                                                                  |
| `update --dry-run`       | Review proposed updates without writing files.                                                                                |

## Install the CLI locally

For a team or a coding assistant, add the CLI as a development dependency and commit your lockfile. If you followed the quick start, run only the first line. For an existing Angular app without iEX UI, the full example adds the Graphite palette, Button, Dialog and Select.

**npm**

```sh
npm install --save-dev @iexexchanger/ui-cli
npm exec -- iex-ui init --preset graphite
npm install
npm exec -- iex-ui add button dialog select --save-base
npm install
```

**pnpm**

```sh
pnpm add -D @iexexchanger/ui-cli
pnpm exec iex-ui init --preset graphite
pnpm install
pnpm exec iex-ui add button dialog select --save-base
pnpm install
```

Use `npm exec -- iex-ui` or `pnpm exec iex-ui` for subsequent commands. Omit `--preset graphite` to keep your palette. The `--save-base` flag saves the original files so the CLI can compare your edits with future releases.

## Coding assistants

If your project installs the CLI in `node_modules`, run this command from the project root to link the bundled Angular skill. Review the suggested skills and clients. The command also scans other dependencies.

```sh
npx skills sync
```

Review any changes to `.gitignore` and `skills-lock.json`. Restart your assistant and check that it lists `iex-ui` once.

With Yarn Plug’n’Play, skip sync and run `yarn iex-ui skill` to print the bundled Markdown. You can also print it with `npm exec -- iex-ui skill`, `pnpm exec iex-ui skill` or `bun run iex-ui skill`.

[Connect the MCP server](https://ui.iexexchanger.com/docs/mcp) to let an assistant search the catalog, read component APIs and preview installations without changing your project. If you use a one-off launcher, [install the skill from GitHub](https://ui.iexexchanger.com/docs/skills) instead.

[All commands](https://ui.iexexchanger.com/docs/cli) · [Yarn and Bun](https://ui.iexexchanger.com/docs/installation#run-once) · [Review updates](https://github.com/iexexchanger/ui/blob/2.x/docs/cli-upgrades.md) · [Schema for tooling](https://www.npmjs.com/package/@iexexchanger/ui-schema)

## License

© 2027 [iEXExchanger](https://iexexchanger.com/). All rights reserved. Check the [license](https://github.com/iexexchanger/ui/blob/2.x/LICENSE) before copying, modifying or distributing code. [Third-party notices](https://github.com/iexexchanger/ui/blob/2.x/THIRD_PARTY_NOTICES.md).
