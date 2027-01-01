/**
 * Keep published package names independent of Create's catalog revision.
 * A recipe still records its exact source hashes and checks them on import.
 */
export const UI_CLI_PACKAGE = '@iexexchanger/ui-cli';
export const UI_MANAGERS = ['pnpm', 'npm', 'yarn', 'bun'] as const;
export type UiPackageManager = (typeof UI_MANAGERS)[number];

/**
 * Install the CLI in the consuming workspace. Its lockfile records the resolved version.
 */
export const UI_CLI_INSTALL = {
    pnpm: `pnpm add -D ${UI_CLI_PACKAGE}`,
    npm: `npm install --save-dev ${UI_CLI_PACKAGE}`,
    yarn: `yarn add -D ${UI_CLI_PACKAGE}`,
    bun: `bun add --dev ${UI_CLI_PACKAGE}`,
} as const;

/**
 * Request the current public release without saving a CLI dependency.
 * Use the package's executable name when the runner requires it explicitly.
 */
export const UI_CLI_ONCE = {
    pnpm: `pnpm dlx ${UI_CLI_PACKAGE}@latest`,
    npm: `npx ${UI_CLI_PACKAGE}@latest`,
    yarn: `yarn dlx ${UI_CLI_PACKAGE}@latest`,
    bun: `bunx --bun ${UI_CLI_PACKAGE}@latest`,
} as const;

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
