# iEX UI documentation

[ui.iexexchanger.com](https://ui.iexexchanger.com/) uses the gallery in [apps/app](../app) for the layout, navigation, live examples, styles, guides and changelog. The documentation app adds Angular server rendering, hydration and metadata. A separate server or database is unnecessary.

## Local development

Use Node.js 24 and the pnpm version in [package.json](../../package.json). Follow [the workspace setup](../../CONTRIBUTING.md) once, then run commands from the repository root.

- `pnpm run examples:serve` starts the gallery on [localhost:4200](http://localhost:4200/).
- `pnpm run docs:serve` starts Angular SSR on [localhost:4300](http://localhost:4300/).
- `pnpm exec playwright install chromium firefox webkit` installs the browsers used for generation and testing.
- `pnpm run docs:verify` creates a production build and runs the site tests against that build. It ignores an inherited `DOCS_ORIGIN`. Use `pnpm run docs:test` for an explicit live check.
- `pnpm run docs:start` serves the last build on [127.0.0.1:4319](http://127.0.0.1:4319/). Stop this process before running local site tests.

## Updating content

Edit components, examples and guide content in their existing locations. If a component or its installation changes, run `pnpm run docs:build` and `pnpm run registry:build`. Review the generated changes and run `pnpm run verify`. Restart the SSR development server after regenerating the API files.

`pnpm run docs:production` reads the current catalog and reference files, compiles Angular, then renders component and guide HTML with the production request handler. The export checks each canonical URL and the number of API sections. Other URLs, including the changelog with its query parameters, render on request. The initial page transfers only its own reference data into the browser.

The export also writes the sitemap, robots.txt, component catalog, Markdown, llms.txt, llms-full.txt and social preview images. These files are build output. Make edits in the original guides, catalog sources or examples.

## Cloudflare

The Worker `iex-ui-docs` serves [ui.iexexchanger.com](https://ui.iexexchanger.com/) as a custom domain. Static Assets serves the generated pages, scripts, media and styles. Requests without a matching file go to Angular, including unknown routes that return HTTP 404.

### Automatic publication

A push to `iexexchanger/ui` on `2.x` starts the Cloudflare Pages project `iex-ui-docs-ci`. Pages runs [the verification script](ci.sh) and [the release script](publish.mjs). The only file in its output directory is a plain 404 page. The existing Worker serves the documentation on the custom domain.

1. The build checks the branch and commit, creates a temporary lockfile and installs dependencies with the pinned pnpm version.
2. It validates the generated documentation, registry, changelog and public API, then builds the site and runs the Chromium, Firefox and WebKit tests.
3. The release script checks the remote branch tip, uploads a tagged Worker version and checks the branch again before switching traffic. A superseded build leaves its uploaded version inactive. The script preserves the existing domain and DNS settings.
4. It compares the live provider guide and JavaScript entry points on the home and provider pages with the verified artifact. A failure at this stage occurs after the traffic switch. Check the active Worker version before retrying or rolling back.

In Cloudflare, open **Workers & Pages → iex-ui-docs-ci → Deployments** to inspect the build log or retry the current commit. Use the following settings when restoring the project.

- Use the repository root, build command `bash apps/docs/ci.sh` and output directory `dist/ci-status`. Enable automatic production deployments only on `2.x`. Disable preview builds and pull request comments.
- Use build image v3 with `NODE_VERSION=24.22.3`, `PNPM_VERSION=12.21.0`, `CI=true` and `SKIP_DEPENDENCY_INSTALL=true`. Keep the package manager version aligned with [package.json](../../package.json).
- The build unpacks missing browser libraries from signed Ubuntu repositories into a temporary directory. WebKit checks the system codec cache, which excludes temporary libraries. The script checks the local codec file and runs the full browser suite with the temporary library path. Recheck the package names and paths if the build image changes.
- Set `CLOUDFLARE_ACCOUNT_ID` and the encrypted secret `UI_DOCS_DEPLOY_TOKEN` only in the production environment. To rotate the secret, grant an account token **Individual Workers Editor** for `iex-ui-docs` only, replace the secret, verify a successful release and revoke the previous token. Keep push access to `2.x` limited to trusted maintainers because this branch controls the release script.

### Manual publication

For a manual release, use a clean checkout of the current branch tip and check that no automated deployment is in progress. With the Cloudflare CLI authenticated in the account that owns the domain, run `pnpm run docs:deploy` to verify, bundle and publish the site. This command also applies the domain configuration. To inspect the upload without publishing, run the following after `pnpm run docs:verify`.

```sh
pnpm run docs:cloudflare
(cd dist/apps/docs && pnpm dlx cf@1.1.0 deploy --prebuilt --dry-run)
```

Only the Worker bundle and client assets from `dist/apps/docs/.cloudflare/output/v1` are deployed. Keep Cloudflare credentials outside the repository.

Check the public site after a release.

```sh
DOCS_ORIGIN=https://ui.iexexchanger.com pnpm run docs:test
```
