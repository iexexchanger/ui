---
name: iex-ui
description: Build and customize Angular interfaces with iEX UI. Use when adding components or blocks, configuring iex-ui.config.json, or updating copied sources while preserving local changes.
---

# Work with iEX UI

iEX UI copies editable Angular sources into the application. Treat the installed files as the source of truth for local behavior. Use the bundled catalog to find components and compare revisions.

## Inspect the application

Start in the directory containing `angular.json` and `package.json`. Use the project's package manager and installed `iex-ui` command. If the task includes setup, [install the CLI](https://ui.iexexchanger.com/docs/installation#install-cli) with `npm install --save-dev @iexexchanger/ui-cli` or `pnpm add -D @iexexchanger/ui-cli`. For a review, inspect the existing project without installing anything.

| Task | npm | pnpm |
| --- | --- | --- |
| Inspect the project | `npm exec -- iex-ui info --json` | `pnpm exec iex-ui info --json` |
| Find a selector | `npm exec -- iex-ui search uiButton --json` | `pnpm exec iex-ui search uiButton --json` |
| Read an item | `npm exec -- iex-ui view button --json` | `pnpm exec iex-ui view button --json` |

Check the project, `installed.items` and `installed.revision` when present. Compare the import prefix, aliases, stylesheet, icon mode and date parser with `iex-ui.config.json` and `iex-ui.lock.json`. In a multi-app workspace, use the same `--project web` for `info`, `init` and `add`, replacing `web` with the target application.

With [MCP](https://ui.iexexchanger.com/docs/mcp), start with `get_project_info`. Use `list_components` or `search_components` to find a family, then inspect `get_component`, `get_examples` and `get_dependencies`. The server uses the installed CLI offline. Its tools are read-only. Confirm the project before using `preview_install` or `preview_blocks`.

## Add only what the application needs

The examples use npm. With pnpm, replace `npm exec -- iex-ui` with `pnpm exec iex-ui`. Use `yarn iex-ui` for Yarn Plug'n'Play or `bun run iex-ui` for Bun.

1. For a new setup, preview `npm exec -- iex-ui init --dry-run`. Omit `--preset` to keep the existing palette. Review the plan before running `init`.
2. Check compatibility with `npm exec -- iex-ui doctor button --json`. Preview the smallest useful set of components with `npm exec -- iex-ui add @iex-ui/button --save-base --dry-run`.
3. Review dependencies, file paths and conflicts. For a requested installation, repeat `add` without `--dry-run`. Keep `--save-base` for three-way merges.

Run the project's install command after each step that changes `package.json`. With pnpm, run `pnpm install` after initialization and again after adding components so the lockfile stays in sync.

## Compose the interface

- **Imports** — Select Button with the registry address `@iex-ui/button`. Import `UiButtonComponent` from `@ui/components/button` using the configured prefix. Add it to the standalone component's `imports`. Check public selectors, inputs and outputs before binding them.
- **Forms** — Inside `ui-field`, connect `<label uiFieldLabel>` and `<input uiInput>` with matching `for` and `id`. Associate hints and errors with the control. Preserve Angular form bindings. Use `<button uiButton type="button">Cancel</button>` for a non-submit action.
- **Early input during SSR** — For Signal Forms text fields that accept edits before hydration, use `<ui-text-input id="address" [formField]="fields.address" />`. Import `UiTextInputComponent` from the same `input` item and `FormField` from `@angular/forms/signals`. Enable [event replay and i18n hydration](https://github.com/iexexchanger/ui/blob/2.x/docs/angular-configuration.md#preserve-form-edits-during-hydration). Verify that text entered before startup reaches the submitted form.
- **Dialogs** — Place the `uiDialogTrigger` button and `ui-dialog-content` under the same `ui-dialog`. Give the panel a `ui-dialog-title`. Check Escape and focus return after closing a nested overlay.
- **Themes and icons** — Inspect semantic tokens with `npm exec -- iex-ui explain button --json`. Reuse Tailwind CSS utilities and scoped providers. Preview palette changes with `npm exec -- iex-ui theme apply teal --dry-run`. Respect the icon mode and give icon-only buttons accessible names.
- **Blocks** — Run `npm exec -- iex-ui blocks list --json` or use `list_blocks` and `get_block`. Connect copied blocks to application data, forms and navigation. Leave out gallery imports and mock data.

## Preserve edits during upgrades

Use the target CLI version. Review `npm exec -- iex-ui outdated --json` or `check_updates`, then inspect `npm exec -- iex-ui diff button`. For untracked sources, use `migrate button --save-base` only when the files match the selected catalog.

With saved bases, `npm exec -- iex-ui update button --merge` previews a merge. Resolve conflicts before applying a reviewed update with `--merge --apply --backup`. Plain `update` writes immediately unless given `--dry-run`. Preserve local edits and avoid `--force`.

Review the diff and lockfiles. Run the application's build and relevant tests. Exercise the changed interaction with a keyboard, at narrow widths and in both themes. For SSR applications, check the initial HTML and hydration.
