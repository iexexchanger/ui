<h1 align="center">
  <img src="./apps/app/public/brand/logo.svg" width="189" height="56" alt="iEX UI">
</h1>

<p align="center">Accessible Angular components built with Tailwind CSS.</p>

<p align="center">
  <a href="https://ui.iexexchanger.com">Documentation</a> ·
  <a href="docs/">Guides</a> ·
  <a href="docs/installation-and-contracts.md">Installation</a> ·
  <a href="docs/assistant.md">AI assistants</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/preview-dark.png">
  <img src="./docs/images/preview-light.png" alt="Form controls, an activity chart, and a team list built with iEX UI">
</picture>

## Quick start

Choose npm or pnpm and run these commands from your Angular app's root directory. The CLI copies the components and their dependencies into your project. Edit the source and track your changes in Git.

**npm**

```sh
npx @iexexchanger/ui-cli@latest init --preset graphite
npx @iexexchanger/ui-cli@latest add button dialog select --save-base
npm install
```

**pnpm**

```sh
pnpm dlx @iexexchanger/ui-cli@latest init --preset graphite
pnpm dlx @iexexchanger/ui-cli@latest add button dialog select --save-base
pnpm install
```

Omit `--preset graphite` to keep your palette. Use `--save-base` to [compare updates](docs/cli-upgrades.md#review-a-merge-and-undo-an-update) with your local edits.

See the [installation guide](docs/installation-and-contracts.md) for requirements, Yarn and Bun commands, and [optional integrations](docs/installation-and-contracts.md#plugins-and-integrations). Browse the [component reference](docs/components) for Angular imports and examples.

## AI assistants

[Install the skill](docs/assistant.md#install-the-iex-ui-skill) for Angular guidance or [connect the local MCP server](docs/assistant.md#start-the-local-server) to inspect components and preview changes without writing files.

## License

© 2027 [iEXExchanger](https://iexexchanger.com/). All rights reserved. [Third-party notices](THIRD_PARTY_NOTICES.md).

Check that you have permission from iEXExchanger before copying, modifying or distributing its code. Third-party materials retain their own terms.
