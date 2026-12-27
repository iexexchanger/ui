# Angular workspace template

Use this template when an Angular workspace or monorepo shares UI source across applications. The CLI can update components in the shared directory without publishing an npm package.

| Path or alias | Purpose |
| --- | --- |
| `apps/web` | Angular application |
| `packages/ui` | Shared component source and UI utilities |
| `@ui/*` | Default TypeScript alias for `packages/ui/*`. Set [`importPrefix`](../../docs/installation-and-contracts.md#choose-an-import-prefix) and run `init --project web` to customize it. |

The template defines source locations and aliases. Your workspace controls dependency installation. For a new workspace, we recommend running `pnpm install` at the workspace root. Existing npm, pnpm, Yarn, and Bun workspaces can keep their settings and lockfiles.

To work on iEX UI itself, follow the [workspace setup instructions](../../CONTRIBUTING.md).
