# Working on iEX UI

Use Node.js 24 and the pnpm version pinned in [package.json](package.json). Follow the [installation guide](docs/installation-and-contracts.md) to create a local lockfile and install dependencies.

```sh
pnpm install --lockfile-only --ignore-scripts
pnpm install --frozen-lockfile
pnpm run examples:serve
```

Open [the gallery](http://localhost:4200/) to try your changes. Keep the local lockfile, credentials, generated builds, and editor settings out of Git.

The [documentation site](apps/docs/README.md) uses the same gallery, themes, examples and API data. Run `pnpm run docs:serve` to try server rendering on port 4300 and `pnpm run docs:verify` to test the production site.

1. Reproduce the issue in a focused test. Use a component test for behavior and a browser test for focus, layout or hydration.
2. Change the source under [packages/ui](packages/ui) or the corresponding workspace package. Keep component imports granular. Check keyboard navigation, both color schemes, right-to-left layout and narrow screens when relevant.
3. Run `pnpm run docs:build` and `pnpm run registry:build` for changes that affect the reference or the installation plan. Review the generated diff and `pnpm run api:diff`. Only update the API snapshot after reviewing the intended API changes.
4. Run `pnpm run changelog:review` and describe user-visible changes in the [changelog](apps/app/src/app/demo/changelog/entries.ts). Keep existing entry IDs stable.
5. Run `pnpm run verify`. For changes to browser behavior, also run the relevant Playwright tests. Check isolated installation with `pnpm run consumers:verify --items button --layouts single,aliases,multi`, replacing `button` with the affected item.

Report security concerns through the [private reporting process](SECURITY.md).
