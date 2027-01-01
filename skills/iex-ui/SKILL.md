---
name: iex-ui
description: Build and customize Angular interfaces with iEX UI. Use when adding components or blocks, working with iex-ui.config.json, or updating copied iEX UI sources while preserving local changes.
---

# Work with iEX UI

The CLI copies editable Angular sources into the application. Check the installed code for local changes before adapting examples from the bundled catalog.

## Inspect the application

Run commands from the directory containing `angular.json` and `package.json`. Use the project's installed `iex-ui` binary. The examples use pnpm. With npm, replace `pnpm exec iex-ui` with `npm exec -- iex-ui`. For a new installation, follow the [CLI setup guide](https://github.com/iexexchanger/ui/blob/2.x/docs/installation-and-contracts.md#install-from-npm) for `@iexexchanger/ui-cli`.

```sh
pnpm exec iex-ui info --json
pnpm exec iex-ui search uiButton --json
pnpm exec iex-ui view button --json
```

Start with `info`. Check `installed.items` and `installed.revision` when present. Confirm the import prefix, aliases, stylesheet, icon mode and optional date parser against `iex-ui.config.json` and `iex-ui.lock.json`. In a multi-application workspace, pass the target name, for example `--project web`, to `info`, `init` and `add`.

If the local `iex-ui mcp` server is connected, use `get_project_info`, `search_components`, `get_component`, `get_examples` and `get_dependencies` for the selected application. The tools are read-only. Use `preview_install` or `preview_blocks` to inspect changes without writing files.

## Add only what the application needs

For a new project, preview `pnpm exec iex-ui init --dry-run`. Omit `--preset` to keep an existing palette. Review the proposed setup before running `init` without `--dry-run`.

```sh
pnpm exec iex-ui add @iex-ui/button --save-base --dry-run
```

Review the files, dependencies and conflicts. Use `pnpm exec iex-ui doctor button --json` to check package compatibility. For a requested installation, repeat `add` without `--dry-run`. Keep `--save-base` for future three-way merges. Run the application's package manager when dependencies change.

## Compose the interface

- **Imports.** `@iex-ui/button` is a registry address. Import `UiButtonComponent` from `@ui/components/button` using the configured prefix. Add it to the standalone component's `imports`. Verify public selectors, inputs and outputs before binding them.
- **Forms.** Inside `ui-field`, associate `<label uiFieldLabel>` with `<input uiInput>` via matching `for` and `id`. Connect the control to visible hints and errors. Keep the application's Angular form bindings. Use `<button uiButton type="button">Cancel</button>` for a non-submit action.
- **Dialogs.** Put the `uiDialogTrigger` button and `ui-dialog-content` under the same `ui-dialog`. Give the panel a `ui-dialog-title`. Check Escape and focus return after closing a nested overlay.
- **Themes and icons.** Inspect `pnpm exec iex-ui explain button --json` for semantic tokens. Reuse the application's Tailwind CSS utilities and scoped providers. Preview palette changes with `pnpm exec iex-ui theme apply teal --dry-run`. Respect the configured icon mode and give icon-only buttons an accessible name.
- **Blocks.** Inspect `pnpm exec iex-ui blocks list --json` or use `list_blocks` and `get_block`. Connect the copied block to application data, forms and navigation. Leave gallery imports and mock data out.

## Preserve edits during upgrades

Use the target CLI version. Review `pnpm exec iex-ui outdated --json` or `check_updates`, then inspect `pnpm exec iex-ui diff button`. For existing untracked sources, use `migrate button --save-base` only when the files match the selected catalog.

With saved bases, `pnpm exec iex-ui update button --merge` previews the merge. Resolve conflicts before applying a reviewed update with `--merge --apply --backup`. Plain `update` writes immediately unless given `--dry-run`. Preserve local changes and avoid `--force`.

Review the resulting diff and lockfiles. Run the application's build and relevant tests. Exercise the changed interaction with a keyboard, at narrow widths and in both themes. For SSR applications, check the initial HTML and hydration.
