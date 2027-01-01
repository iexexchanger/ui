# Use iEX UI with a coding assistant

The iEX UI CLI can serve local component references, project settings and installation previews
over [MCP stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports#stdio).
It can also print a short skill for assistants that accept Markdown instructions. Both features
are optional and use the CLI installed by the developer.

## Start the local server

Install the [CLI archive](cli-upgrades.md#build-a-private-cli-archive) in the Angular project.
For a client that accepts an MCP configuration object, point the command at the installed binary.
Use absolute paths if the client starts in a different directory.

```json
{
    "mcpServers": {
        "iex-ui": {
            "command": "/path/to/my-app/node_modules/.bin/iex-ui",
            "args": ["mcp", "--cwd", "/path/to/my-app"]
        }
    }
}
```

For a multi-application workspace, append `"--project", "web"` to the arguments. Replace
`web` with the Angular project name. The host fixes the working directory and project at
startup. Tool arguments cannot select a different directory, download another catalog or
request writes.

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

## Browse an exported catalog

Configure the workspace with `iex-ui registry connect <url-pattern>` and review the
[external client comparison](audits/registry-client.md) for MCP setup and discovery checks.

## Generate an optional skill

Run `iex-ui skill` to inspect the instructions. In a new directory outside your repository,
save the output as `iex-ui/SKILL.md` and point a compatible assistant at that folder.

```sh
mkdir -p "$HOME/local-skills/iex-ui"
./node_modules/.bin/iex-ui skill > "$HOME/local-skills/iex-ui/SKILL.md"
```

The CLI writes the guide to standard output only. Shell redirection replaces an existing
file at the destination, so review any local changes before regenerating the skill.
No server is required for the CLI-based instructions.
