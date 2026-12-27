# Angular application template

Use this template to install iEX UI source files directly in a single Angular application.

| Path or alias | Purpose |
| --- | --- |
| `src/ui` | Component source and shared UI files |
| `@ui/*` | Default TypeScript alias for `src/ui/*`. Change [`importPrefix`](../../docs/installation-and-contracts.md#choose-an-import-prefix) to use a different name. |
| `src/tailwind.css` | Global entry point for tokens, base styles, and `ui/styles` |
| `iex-ui.config.json` | Installation paths, aliases, and registry settings |

The template preserves your application’s `package.json` and lockfile. For a new application, we recommend pnpm. After installing the source files with the CLI, run `pnpm install` from the application root. Existing projects can keep npm, pnpm, Yarn, or Bun and their current lockfile.

To work on iEX UI itself, follow the [workspace setup instructions](../../CONTRIBUTING.md).
