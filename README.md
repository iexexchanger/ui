<h1 align="center">
  <img src="./apps/app/public/brand/logo.svg" width="189" height="56" alt="iEX UI">
</h1>

<p align="center">Accessible Angular components built with Tailwind CSS.</p>

<p align="center">
  <a href="https://ui.iexexchanger.com">Documentation</a> ·
  <a href="docs/components">Components</a> ·
  <a href="docs/installation-and-contracts.md">Installation</a> ·
  <a href="docs/assistant.md">MCP setup</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/preview-dark.png">
  <img src="./docs/images/preview-light.png" alt="Form controls, an activity chart, and a team list built with iEX UI">
</picture>

## Quick start

The iEX UI CLI copies component source files into your Angular app. You can customize the templates and styles in place and track your changes in Git.

[Install the CLI](docs/installation-and-contracts.md#install-from-a-team-archive), then run these commands from the root of your app.

```sh
pnpm exec iex-ui init --preset graphite
pnpm exec iex-ui add button dialog select --save-base
pnpm install
```

The first command applies the Graphite color palette. The `--save-base` flag keeps the original component files so you can [compare updates](docs/cli-upgrades.md#review-a-merge-and-undo-an-update) with your local edits.

If you cloned this repository, you can [run the CLI from source](docs/installation-and-contracts.md#install-your-first-components) or [start the gallery locally](CONTRIBUTING.md).

## AI assistants

[Connect your coding assistant via MCP](docs/assistant.md) to explore component APIs and examples, inspect project settings, and preview installations without changing any files.

## License

© 2027 [iEXExchanger](https://iexexchanger.com/). All rights reserved. [Third-party notices](THIRD_PARTY_NOTICES.md).

Check that you have permission from iEXExchanger before copying, modifying or distributing its code. Third-party materials retain their own terms.
