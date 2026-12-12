# iEX UI documentation

[ui.iexexchanger.com](https://ui.iexexchanger.com/) uses the gallery in [apps/app](../app) for the layout, navigation, live examples, styles, guides and changelog. The documentation app adds Angular server rendering, hydration and metadata. A separate server or database is unnecessary.

## Local development

Use Node.js 24 and the pnpm version in [package.json](../../package.json). Follow [the workspace setup](../../CONTRIBUTING.md) once, then run commands from the repository root.

- `pnpm run examples:serve` starts the gallery on [localhost:4200](http://localhost:4200/).
- `pnpm run docs:serve` starts Angular SSR on [localhost:4300](http://localhost:4300/).
- `pnpm exec playwright install chromium firefox webkit` installs the browsers used for generation and testing.
- `pnpm run docs:verify` creates a production build and runs the site tests against that build.
- `pnpm run docs:start` serves the last build on [127.0.0.1:4319](http://127.0.0.1:4319/). Stop this process before running local site tests.

## Updating content

Edit components, examples and guide content in their existing locations. If a component or its installation changes, run `pnpm run docs:build` and `pnpm run registry:build`. Review the generated changes and run `pnpm run verify`. Restart the SSR development server after regenerating the API files.

`pnpm run docs:production` reads the current catalog and reference files, compiles Angular, then renders component and guide HTML with the production request handler. The export checks each canonical URL and the number of API sections. Other URLs, including the changelog with its query parameters, render on request. The initial page transfers only its own reference data into the browser.

The export also writes the sitemap, robots.txt, component catalog, Markdown, llms.txt, llms-full.txt and social preview images. These files are build output. Make edits in the original guides, catalog sources or examples.

## Cloudflare

The Worker `iex-ui-docs` serves [ui.iexexchanger.com](https://ui.iexexchanger.com/) as a custom domain. Static Assets serves the generated pages, scripts, media and styles. Requests without a matching file go to Angular, including unknown routes that return HTTP 404.

With the Cloudflare CLI authenticated in the account that owns the domain, run `pnpm run docs:deploy` to verify, bundle and publish the site. To inspect the upload without publishing, run the following after `pnpm run docs:verify`.

```sh
pnpm run docs:cloudflare
(cd dist/apps/docs && pnpm dlx cf@1.1.0 deploy --prebuilt --dry-run)
```

Only the Worker bundle and client assets from `dist/apps/docs/.cloudflare/output/v1` are deployed. Keep Cloudflare credentials outside the repository. Publishing the website and pushing source changes to Git are separate operations.

Check the public site after a release.

```sh
DOCS_ORIGIN=https://ui.iexexchanger.com pnpm run docs:test
```
