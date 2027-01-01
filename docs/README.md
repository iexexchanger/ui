# iEX UI documentation

[Try the live examples](https://ui.iexexchanger.com/) or [install your first components](installation-and-contracts.md). The CLI copies Angular source files and Tailwind CSS v4 styles into your project. You can edit the files directly and review upstream changes before applying them.

## Build an Angular application

| Task                                       | Guides                                                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Set up your workspace                      | [Installation](installation-and-contracts.md) · [CLI commands](../packages/cli/README.md#commands) · [AI assistants and MCP](assistant.md) |
| Find a component and check its API         | [Component reference](components/) · [Button](components/button.md) · [Dialog](components/dialog.md) · [Select](components/select.md)      |
| Configure application and feature defaults | [Angular configuration](angular-configuration.md) · [Providers](providers.md) · [Icons](icons.md)                                          |
| Style a page or reuse a design             | [Themes and blocks](themes-and-blocks.md) · [Create recipes](recipes.md) · [Portable themes](portable-themes.md)                           |
| Adapt layouts to the device                | [Control sizing](design-profiles.md) · [Adaptive controls](adaptive-controls.md) · [Mobile hosts](mobile-host.md)                          |
| Handle input and selection                 | [Forms and validation](form-workflows.md) · [Keyboard navigation with custom markup](headless-navigation.md)                               |
| Work with large datasets                   | [Indexed search](indexed-search.md) · [Rendering performance](rendering-performance.md)                                                    |
| Add optional integrations                  | [UI SDK](ui-sdk.md) · [External registry clients](audits/registry-client.md)                                                               |
| Keep local edits during an upgrade         | [Compare and merge changes](cli-upgrades.md) · [Migration guide](migration.md)                                                             |

## Build tools for iEX UI

- [Browse the registry](../registry/README.md) to inspect files and dependencies before installing a component.
- [Configure a named source](registry-sources.md) to review a remote catalog and save a snapshot.
- [Validate configuration and manifests](../packages/schema/README.md) with the standalone schema package.

## For maintainers

[Contribute to iEX UI](../CONTRIBUTING.md) · [Run the documentation site](../apps/docs/README.md) · [Verify a change](quality.md) · [Measure performance](performance.md) · [Prepare a release](releasing.md)
