import { RECIPE_CATALOG } from '../recipe-catalog.generated';

/**
 * Pin setup instructions to the CLI that ships the catalog used by Create.
 * Recipe revisions can differ between versions of the same component family.
 */
export const UI_CLI_PACKAGE = `@iexexchanger/ui-cli@${RECIPE_CATALOG.version}`;

/**
 * Run the local binary with the application's package manager. Consumers do not
 * inherit the CLI development scripts used by the source checkout.
 */
export const UI_CLI_RUNNER = {
    npm: 'npm exec -- iex-ui',
    pnpm: 'pnpm exec iex-ui',
    yarn: 'yarn iex-ui',
    bun: 'bun run iex-ui',
} as const;
