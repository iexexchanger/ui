# Use iEX UI with a coding assistant

Choose the tools your assistant needs. You can use the skill and MCP together or separately.

| Goal | Start here |
| --- | --- |
| Teach an assistant how to compose and update Angular components | [Install the iEX UI skill](#install-the-iex-ui-skill) |
| Inspect your project's configuration and preview changes | [Connect the local MCP server](#start-the-local-server) |
| Find a component by name or selector and inspect its dependencies | [Use the bundled registry](#use-the-bundled-registry) |
| Share a guide with an assistant that accepts text | [Use Markdown and llms.txt](#use-markdown-and-llmstxt) |

## Install the iEX UI skill

The [skill](../skills/iex-ui/SKILL.md) explains how to check the project's import prefix,
choose components and blocks, preview installations and preserve local changes during updates.
Read it first, then run the [Skills CLI](https://github.com/vercel-labs/skills/blob/main/docs/commands.md)
from your application directory. Choose your assistant and review where the installer will
save the skill.

```sh
npx skills add iexexchanger/ui
```

Append `--list` to inspect the available skill without installing it. To use a local checkout,
run `npx skills add ../ui/skills/iex-ui` from a neighboring application directory.
Install the [iEX UI CLI](installation-and-contracts.md#install-from-npm)
in the application to run component commands. Try asking your assistant for a plan.

> Use the iEX UI skill to plan a settings form with Select and Button. Check our import
> prefix and show which files and dependencies we need. Leave the project unchanged.

### Generate an optional skill

If you prefer the instructions bundled with your CLI version, run `pnpm exec iex-ui skill`
or `npm exec -- iex-ui skill`. The command prints Markdown to standard output. To save it
for a compatible assistant, choose a new directory and point the assistant at that folder.

```sh
mkdir -p "$HOME/local-skills/iex-ui"
./node_modules/.bin/iex-ui skill > "$HOME/local-skills/iex-ui/SKILL.md"
```

Shell redirection replaces an existing file at the destination. Review local edits before
regenerating the file. Both versions use the name `iex-ui`, so choose one per assistant.

## Start the local server

[Install `@iexexchanger/ui-cli`](installation-and-contracts.md#install-from-npm) in your Angular
project. The CLI includes a read-only MCP server and catalog. Your assistant starts the server
on demand and communicates over [MCP stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports#stdio).
Installing the CLI leaves your editor settings unchanged.

Open the directory containing `angular.json` in your client. Use Node.js 24.15 or later in
the 24.x line and make sure the client can run `npx`. The examples use the installed CLI
offline and decline automatic package installation. Merge the entry into your existing
settings. Keep any other servers.

### Codex

In a trusted project, add this section to [`.codex/config.toml`](https://developers.openai.com/codex/mcp/).

```toml
[mcp_servers.iex-ui]
command = "npx"
args = [
  "--offline",
  "--no",
  "@iexexchanger/ui-cli",
  "mcp"
]
```

### Cursor, Claude Code and VS Code

Use the same server entry in the project configuration for your client.

| Client | Project file |
| --- | --- |
| [Cursor](https://cursor.com/docs/context/mcp) | `.cursor/mcp.json` |
| [Claude Code](https://code.claude.com/docs/en/mcp) | `.mcp.json` in the workspace root |
| [VS Code with the Copilot harness](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) | `.mcp.json` in the workspace root |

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

In VS Code, enable workspace-root configuration for the Copilot harness. Register the
server in just one place per client.

### Adapt the launch command

For a multi-application workspace, append `"--project", "web"` to the arguments. Replace
`web` with the Angular project name. The host fixes the working directory and project at
startup. Tool arguments cannot select a different directory, download another catalog or
request writes.

If your client starts outside the workspace, set its working directory to the Angular
project root. In Codex, add `cwd = "/path/to/my-app"` in the server section. For a
[private build](cli-upgrades.md#build-a-private-cli-archive), replace the public package
name with `@iexexchanger/iex-ui-cli`.

When developing iEX UI from a checkout, build the CLI with `pnpm run cli:build` and use
`node` as the command. Pass the absolute path to `packages/cli/dist/index.js` before
`mcp` in the arguments. Reserve standard output for JSON-RPC messages. Close the input
pipe to end the session.

## Check the connection

After [initialization](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle),
ask the assistant to list the available iEX UI tools. Then try this request.

> Find the Select component in my Angular project. Show its import path, an example and the
> steps to add it alongside Dialog. Preview any changes and leave the project untouched.

| Tool                | Arguments                       | Result                                                                                                          |
| ------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `get_project_info`  | None                            | Catalog and installed revisions, application paths, effective import prefix, icon mode and optional date parser |
| `list_components`   | None                            | Names and descriptions of all component families                                                                |
| `search_components` | `{"query":"uiButton"}`          | Matching items, including selector and alias matches                                                            |
| `get_component`     | `{"name":"button"}`             | API and keyboard guidance, with imports adapted to the configured prefix                                        |
| `get_examples`      | `{"name":"button"}`             | Example from the bundled Markdown guide                                                                         |
| `get_dependencies`  | `{"name":"date-picker"}`        | Transitive registry items and package names with optional dependencies resolved                                 |
| `list_blocks`       | None                            | Reusable screen compositions                                                                                    |
| `get_block`         | `{"name":"settings-panel"}`     | Template source from the distributed catalog                                                                    |
| `preview_install`   | `{"items":["select","dialog"]}` | Component file and package changes                                                                              |
| `preview_blocks`    | `{"items":["settings-panel"]}`  | Block and dependency changes                                                                                    |
| `check_updates`     | None                            | Local edits and upstream changes relative to the installed baseline                                             |

Item names also accept the `@iex-ui/` namespace. Select up to 32 items in one preview.
A fresh project can browse the catalog before initialization. Run `iex-ui init` before
requesting project-specific installation previews. Update checks require an installation
record. They compare files with the catalog available to the server and perform no network
requests. Use the [CLI review workflow](cli-upgrades.md) to inspect and apply an update.

The client receives local metadata, including the project path, component choices and file
names. Choose a client appropriate for that project. Bundled guides describe the publisher's
revision. Check local source changes before relying on a binding.

The packaged CLI includes the example markup. To see the imports, state and event handlers,
open the path shown by `get_examples` in the matching iEX UI checkout. The archive omits
the gallery application. Use the public Angular entry points in your own code.

## Attach a resource or start a prompt

Clients with MCP resource support can list the bundled Markdown guides and attach one at a time.
Choose `iex-ui://guides/skill` to read the skill that ships with your CLI or
`iex-ui://components/button` to get the Button API and example with the configured import prefix.
Use the URI returned by `resources/list` for each component. These resources are available offline.

| Prompt | Arguments | What the assistant is asked to do |
| --- | --- | --- |
| `plan_component` | `{"component":"button"}` | Inspect the project and API, then preview the files, dependencies and conflicts. |
| `review_updates` | `{}` | Compare the installed files with the bundled catalog and highlight local edits. |

Retrieving a prompt returns text. Your client decides which tools to run. If the client only
supports tools, use the example request above. Run `pnpm exec iex-ui info --json` in the
workspace to compare the project settings with the assistant's response.

## Use the bundled registry

The CLI and local MCP server read the [catalog](../registry/README.md) that ships with your
CLI version. You can search it offline. Run these commands in an initialized Angular workspace.

```sh
pnpm exec iex-ui search uiButton --json
pnpm exec iex-ui view @iex-ui/button --json
pnpm exec iex-ui add button dialog --dry-run
```

For npm, replace `pnpm exec iex-ui` with `npm exec -- iex-ui`. Use `@iex-ui/button` or
`button` to select a registry item. Import the installed Angular component from
`@ui/components/button` with the default import prefix. To use a different source,
see [named registries](registry-sources.md).

### Browse an exported catalog

Browse the [public index](https://ui.iexexchanger.com/r/registry.json) or inspect a single
item such as [Button](https://ui.iexexchanger.com/r/button.json). The public URL pattern
is `https://ui.iexexchanger.com/r/{name}.json`. You can also host a
[static export](../registry/README.md#export-a-static-catalog) that matches your release.

To use an external MCP client with a hosted export, preview `iex-ui registry connect <url-pattern>`
and review the [connection steps](audits/registry-client.md#configure-the-workspace) before
applying the mapping to `components.json`. The local iEX UI server works without a hosted export.

## Use Markdown and llms.txt

Share one [component guide](components/) when you need an API or example. For instance,
pair the [Select guide](components/select.md) with your own form template and ask the
assistant to check its accessible name and keyboard behavior.

Use the [documentation index](https://ui.iexexchanger.com/llms.txt) to find
[individual references](https://ui.iexexchanger.com/components/select.md) or download
[the full text](https://ui.iexexchanger.com/llms-full.txt). Use the files from the build that matches your project
when providing a larger set of references.
