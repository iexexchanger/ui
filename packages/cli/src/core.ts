/**
 * Read-only entry point for browsing the catalog and planning installations. Importing it runs no
 * commands. Use the CLI to apply a plan.
 */
export {
    assertRealPathInsideDirectory,
    assertSafeRelativePath,
    readJsonFile,
    relativePosix,
} from './fs.js';
export type { AtomicWrite } from './fs.js';
export {
    formatFileDiff,
    hashContents,
    planInstallation,
    readInstallManifest,
} from './installation.js';
export type { InstallationMode, InstallationPlan, InstallManifest } from './installation.js';
export {
    createPackageJsonUpdate,
    loadConfig,
    loadRegistry,
    resolveRegistryItems,
    resolveRegistrySourcePath,
    searchItems,
} from './registry.js';
export type { LoadedRegistry, PackageJsonUpdate } from './registry.js';
export { createProjectSetup } from './setup.js';
export { isDependencyRange } from './compatibility.js';
export { asIexUiConfig } from '@iexexchanger/iex-ui-schema';
export type {
    IexUiConfig,
    IexUiRegistryItem,
    IexUiRegistryFile,
} from '@iexexchanger/iex-ui-schema';
export { analyzeRegistry, checkCompatibility, registryCycles } from './diagnostics.js';
export type { RegistryReport, FamilyReport, SourceMetrics, CompatibilityReport } from './diagnostics.js';
export { listThemes, getTheme, parseTheme, serializeTheme } from '@iexexchanger/iex-ui-schema';
export { listBlocks, getBlock, type UiBlock } from './blocks.js';
