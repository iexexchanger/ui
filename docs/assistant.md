# Use iEX UI with a coding assistant

The **MCP server** lets an assistant inspect your Angular project, read component guides and preview changes. The **[iEX UI skill](#install-the-iex-ui-skill)** teaches it how to compose components and preserve local edits. You can use either one independently.

## Start the local server

Install the CLI in the directory containing `angular.json` and `package.json`. It includes the MCP server, component catalog and skill. Use Node.js 24.15 or later in the 24.x line and choose your project's package manager.

| Package manager | Install the CLI | Check the project |
| --- | --- | --- |
| npm | `npm install --save-dev @iexexchanger/ui-cli` | `npm exec -- iex-ui info --json` |
| pnpm | `pnpm add -D @iexexchanger/ui-cli` | `pnpm exec iex-ui info --json` |
| Yarn | `yarn add -D @iexexchanger/ui-cli` | `yarn iex-ui info --json` |
| Bun | `bun add --dev @iexexchanger/ui-cli` | `bun run iex-ui info --json` |

You can browse the catalog immediately. [Initialize iEX UI](installation-and-contracts.md#install-from-npm) before previewing installations.

Open the Angular workspace in your assistant. Merge the entry below into your client's settings, keeping any existing servers. The client starts the installed CLI on demand over [MCP stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports#stdio). The launcher works offline and declines automatic installation.

### Codex

Add this section to [`.codex/config.toml`](https://developers.openai.com/codex/mcp/) in a trusted project.

```toml
[mcp_servers.iex-ui]
command = "npx"
args = ["--offline", "--no", "@iexexchanger/ui-cli", "mcp"]
```

### Cursor, Claude Code and VS Code

| Client | File relative to the workspace root |
| --- | --- |
| [Cursor](https://cursor.com/docs/context/mcp) | `.cursor/mcp.json` |
| [Claude Code](https://code.claude.com/docs/en/mcp) | `.mcp.json` |
| [VS Code with the Copilot harness](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) | `.mcp.json` |

```json
{
    "mcpServers": {
        "iex-ui": {
            "type": "stdio",
            "command": "npx",
            "args": ["--offline", "--no", "@iexexchanger/ui-cli", "mcp"]
        }
    }
}
```

Claude Code and the VS Code Copilot harness can share the same entry. In VS Code, the workspace-root setting controls guided setup. An existing `.mcp.json` also works when that setting is off.

### Adapt the launch command

- **Multiple applications.** Append `"--project", "web"` to the argument list, replacing `web` with your Angular project name. Use the same `--project web` when running the CLI.
- **Different working directory.** Set the client's working directory to the Angular workspace root. In Codex, add `cwd = "/path/to/my-app"` to the server section.
- **Yarn Plug'n'Play.** Set `command` to `yarn` and `args` to `["iex-ui", "mcp"]`. The offline npx launcher cannot resolve a PnP installation.
- **Bun.** Set `command` to `bun` and `args` to `["run", "iex-ui", "mcp"]`.

## Check the connection

Restart your client and approve the project server if prompted. Ask your assistant to make a real call.

> Use iEX UI to check the active project and import prefix. Find Select, show an accessible example and preview adding it with Dialog. Leave the project unchanged.

Look for `get_project_info`, `get_examples` and `preview_install` in the tool history. Compare the reported project and import prefix with `iex-ui info --json`.

| Tool | Arguments | Result |
| --- | --- | --- |
| `get_project_info` | `{}` | Project paths, import prefix, icon mode, date parser and installed revisions |
| `list_components` | `{}` | Component families and descriptions |
| `search_components` | `{"query":"uiButton"}` | Matches by name, selector, alias or description |
| `get_component` | `{"name":"button"}` | API, selectors and keyboard guidance with your import prefix |
| `get_examples` | `{"name":"button"}` | Example markup from the bundled guide |
| `get_dependencies` | `{"name":"date-picker"}` | Transitive items and packages for your configuration |
| `list_blocks` | `{}` | Reusable layouts and their dependencies |
| `get_block` | `{"name":"settings-panel"}` | Block metadata and template source |
| `preview_install` | `{"items":["select","dialog"]}` | Proposed file and package changes |
| `preview_blocks` | `{"items":["settings-panel"]}` | Proposed block files and dependencies |
| `check_updates` | `{}` | Local edits and catalog changes since installation |

Tools accept short names such as `button` and qualified names such as `@iex-ui/button`. A preview accepts up to 32 items. All tools are read-only. The client receives local details such as project paths and file names. The server uses the workspace and project selected at startup.

## Attach a resource or start a prompt

Use `resources/list` to find Markdown guides. Attach `iex-ui://components/button` for the Button API and example, or `iex-ui://guides/skill` for the bundled skill. Both work offline.

The Anatomy section links to the source on GitHub. Opening a link requires internet access and shows the current 2.x branch. The guide and example come from your installed CLI, so they remain available offline even if the branch has changed.

| Prompt | Arguments | What it asks the assistant to do |
| --- | --- | --- |
| `plan_component` | `{"component":"button"}` | Inspect the API and preview files, dependencies and conflicts. Use a short component name. |
| `review_updates` | `{}` | Compare installed files with the bundled catalog and identify local edits. |

A prompt returns instructions. Your client decides which tools to call. If it supports tools only, use the [example request](#check-the-connection).

## Install the iEX UI skill

Choose one source for the [skill](../skills/iex-ui/SKILL.md). Use the installed CLI for instructions that match your project, or GitHub for the latest guidance.

### From the installed npm package

If you installed `@iexexchanger/ui-cli` in your application, run the [Skills CLI](https://github.com/vercel-labs/skills) from that directory.

```sh
npx skills sync
```

Review the proposed skills and target clients. This command scans other project dependencies too. It links the installed instructions so they follow package updates. Restart your assistant and verify that it lists `iex-ui`. If your package manager does not create a `node_modules` directory, use GitHub or [print the skill](#generate-an-optional-skill).

If an older CLI has no discoverable skill, update the CLI or print the instructions manually. Sync skips an existing GitHub installation. Keep one source per project to avoid conflicting instructions. Review any changes to `.gitignore`. For CI, review and commit the generated `skills-lock.json` after a local sync.

### From GitHub

For a project using a one-off launcher, list the available skills before installing.

```sh
npx skills add iexexchanger/ui --list
npx skills add iexexchanger/ui
```

Select `iex-ui`, choose your client and use project scope. Restart the assistant and check that it lists the skill. This installs the current upstream instructions.

> Use the iEX UI skill to plan a settings form. Reuse our installed controls, check the icon settings and show which files a new Select would need.

### Generate an optional skill

Print the instructions from the CLI installed in your project. With Yarn Plug'n'Play, use the Yarn command directly.

| Package manager | Print the skill |
| --- | --- |
| npm | `npm exec -- iex-ui skill` |
| pnpm | `pnpm exec iex-ui skill` |
| Yarn | `yarn iex-ui skill` |
| Bun | `bun run iex-ui skill` |

Save the printed Markdown as `iex-ui/SKILL.md` in your client's skills directory. Keep one copy per client and review existing edits before replacing it.

## Use the bundled registry

Run these commands in your initialized workspace. With pnpm, replace `npm exec -- iex-ui` with `pnpm exec iex-ui`.

```sh
npm exec -- iex-ui search uiButton --json
npm exec -- iex-ui view @iex-ui/button --json
npm exec -- iex-ui add button dialog --dry-run
```

The registry address is `@iex-ui/button`. With the default import prefix, Angular imports `UiButtonComponent` from `@ui/components/button`. Compare the guide with any changes in your application's copied sources.

### Browse an exported catalog

External clients can browse the [public index](https://ui.iexexchanger.com/r/registry.json) and [Button manifest](https://ui.iexexchanger.com/r/button.json). The public URL pattern is `https://ui.iexexchanger.com/r/{name}.json`. Review the [external client setup](audits/registry-client.md#configure-the-workspace) before changing `components.json`. The local MCP server uses its bundled catalog.

## Use Markdown and llms.txt

Share the [Select guide](https://ui.iexexchanger.com/components/select.md) with your form template and ask the assistant to check labels and keyboard behavior. Use [llms.txt](https://ui.iexexchanger.com/llms.txt) to find individual guides or [llms-full.txt](https://ui.iexexchanger.com/llms-full.txt) for the complete reference.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The server is missing | Inspect the entry with `codex mcp get iex-ui`, `claude mcp get iex-ui` or `cursor-agent mcp list-tools iex-ui`. In VS Code, open **MCP: List Servers**. |
| The offline launcher cannot find the CLI | Check that the client can run Node and `npx`. Install the CLI in the workspace the client opens and check the [launcher for your package manager](#adapt-the-launch-command). |
| The wrong application is selected | Pass `--project` at startup and restart the server. Tool arguments cannot switch projects. |
| Update checks report no baseline | [Install or adopt the components](cli-upgrades.md) before running `check_updates`. |
| A list request returns an invalid cursor error | Retry without `cursor`. The server returns the complete list in one response. |
