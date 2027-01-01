<h1 align="center">
  <img src="./apps/app/public/brand/logo.svg" width="189" height="56" alt="iEX UI">
</h1>

<p align="center">Accessible Angular components built with Tailwind CSS.</p>

<p align="center">
  <a href="https://ui.iexexchanger.com">Documentation</a> ·
  <a href="docs/components">Components</a> ·
  <a href="docs/installation-and-contracts.md">Installation</a> ·
  <a href="docs/assistant.md">AI assistants</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/preview-dark.png">
  <img src="./docs/images/preview-light.png" alt="Form controls, an activity chart, and a team list built with iEX UI">
</picture>

## Quick start

The iEX UI CLI copies component source files into your Angular app. You can customize the templates and styles in place and track your changes in Git.

Run these commands from your Angular app's root directory. See the [installation guide](docs/installation-and-contracts.md#choose-a-package) for prerequisites and npm commands.

```sh
pnpm add -D -E @iexexchanger/ui-cli@2.0.0
pnpm exec iex-ui init --preset graphite
pnpm exec iex-ui add button dialog select --save-base
pnpm install
```

Omit `--preset graphite` to keep your existing palette. The `--save-base` flag keeps the original component files so you can [compare updates](docs/cli-upgrades.md#review-a-merge-and-undo-an-update) with your local edits.

If you cloned this repository, you can [run the CLI from source](docs/installation-and-contracts.md#install-your-first-components) or [start the gallery locally](CONTRIBUTING.md). For custom theme tools, see the [standalone schema API](docs/portable-themes.md#extend-one-brand).

## AI assistants

[Install the iEX UI skill](docs/assistant.md#install-the-iex-ui-skill) for Angular guidance or print it with `pnpm exec iex-ui skill`. [Connect MCP](docs/assistant.md#start-the-local-server) to search the [bundled registry](docs/assistant.md#use-the-bundled-registry) and preview changes in your project without writing files.

## License

© 2027 [iEXExchanger](https://iexexchanger.com/). All rights reserved. [Third-party notices](THIRD_PARTY_NOTICES.md).

Check that you have permission from iEXExchanger before copying, modifying or distributing its code. Third-party materials retain their own terms.
