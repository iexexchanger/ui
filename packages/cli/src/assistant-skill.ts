import type { CliContext } from './commands.js';

/**
 * Print a portable consumer guide for an assistant chosen by the developer. Keep the skill
 * independent of one app's current paths and version so a later upgrade cannot leave stale
 * imports in the instructions. The caller controls where, if anywhere, to save the output.
 */
export function printAssistantSkill(context: CliContext, values: readonly string[]): void {
    if (values.length) throw new Error('Usage: iex-ui skill');
    context.stdout(`---
name: iex-ui
description: Build, customize and upgrade Angular interfaces that use iEX UI, its CLI, components, blocks or registry.
---

# Work with iEX UI

## Check the target

Run \`iex-ui info --json\` with the project's installed CLI, or use the local MCP
tool \`get_project_info\`. Read the effective import prefix, aliases, selected Angular
project, icons and installed revision. In a shared workspace, specify the intended
application with \`--project\` on commands that configure its build.

## Compose a screen

- Look up the component with \`iex-ui search <query> --json\` and \`iex-ui view <item> --json\`.
  The MCP tools \`get_component\` and \`get_examples\` show the bundled reference.
  Inspect the installed public API for local changes before using a binding.
- Use \`@iex-ui/button\` as a registry address. Import the Angular symbol from
  \`@ui/components/button\` with the project's actual prefix in place of \`@ui\`.
  Keep application code independent of gallery imports, styles and mock data.
- Compose standalone controls with the documented inputs and events. Preserve native
  form semantics, labels, keyboard navigation and focus when an overlay closes.
  Reuse application providers for compact layouts and respect disabled optional packages.
- Check \`iex-ui blocks list --json\` for reusable screens. Applications own copied
  blocks and connect their data, validation and navigation.

## Install or upgrade

Preview \`iex-ui add <items> --dry-run\` or call \`preview_install\`. For an approved
installation use \`--save-base\` to support later three-way merges. Run the consumer's
package manager when dependencies change. Use \`iex-ui migrate <items> --save-base\`
only for existing files that match the selected catalog.

Review \`iex-ui outdated --json\` and \`iex-ui diff\` before updating customized files.
Use \`iex-ui update --merge\` to inspect a merge when bases exist. Preserve local edits,
resolve overlapping changes explicitly and keep a backup before applying an update.
Compile the consumer and test the changed interaction in its actual layout.`);
}
