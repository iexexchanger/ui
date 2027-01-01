import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import {
    asIexUiConfig,
    asIexUiRegistry,
    createCatalogSearch,
    type IexUiConfig,
    type IexUiRegistry,
    type IexUiRegistryFile,
    type IexUiRegistryItem,
    validateIexUiConfig,
    validateIexUiRegistry,
} from '@iexexchanger/iex-ui-schema';

import {
    assertInsideDirectory,
    assertRealPathInsideDirectory,
    assertSafeRelativePath,
    isFile,
    readJsonFile,
    relativePosix,
    resolveConfigPath,
    resolveInside,
} from './fs.js';
import {
    assertCompatibleDependency,
    assertProjectCompatibility,
    CDK_FRAMEWORK_PEERS,
    isDependencyRange,
    missingDependencyVersion,
    readDeclaredDependencies,
} from './compatibility.js';
import { rewriteInstalledImports, type ModuleReferenceCache } from './imports.js';
import { requireJsonObject, requireStringArray, requireStringRecord } from './json.js';
import { assertAcyclicRegistry } from './registry-graph.js';
import {
    installationItem,
    naturalDateTarget,
    type InstallationOptions,
} from './optional-assets.js';

/**
 * The CLI and static catalog use the same item addresses. Angular imports use the application's
 * own path aliases, and installation records keep the short item names.
 */
export const REGISTRY_NAMESPACE = '@iex-ui';

/**
 * Keep the catalog and its name index together. A pinned installation also carries the
 * verified bytes for its entire selection, keyed by the publisher's relative file paths.
 */
export interface LoadedRegistry {
    readonly rootDir: string;
    readonly registry: IexUiRegistry;
    readonly itemByName: ReadonlyMap<string, IexUiRegistryItem>;
    readonly verifiedSources?: ReadonlyMap<string, Uint8Array>;
}

export interface ValidationIssue {
    readonly scope: 'config' | 'registry' | 'filesystem' | 'integrity';
    readonly message: string;
}

export interface InstallOperation {
    readonly itemName: string;
    readonly sourcePath: string;
    readonly targetPath: string;
    readonly writePath: string;
    readonly exists: boolean;
    readonly contents: Uint8Array;
    readonly mode: number;
}

export interface DependencyAddition {
    readonly name: string;
    readonly version: string;
}

export interface PackageJsonUpdate {
    readonly targetPath: string;
    readonly contents: string;
    readonly mode: number;
    readonly additions: readonly DependencyAddition[];
}

/**
 * Loads the registry from the current checkout.
 * @param rootDir Library root.
 * @returns Registry with items indexed by name.
 */
export function loadRegistry(rootDir: string): LoadedRegistry {
    const registryPath = assertRealPathInsideDirectory(
        rootDir,
        join(rootDir, 'registry/registry.json'),
        'repository root',
    );
    const registry = asIexUiRegistry(readJsonFile(registryPath));
    const itemByName = new Map<string, IexUiRegistryItem>();

    for (const item of registry.items) {
        itemByName.set(item.name, item);
    }

    return {
        rootDir,
        registry,
        itemByName,
    };
}

/**
 * Loads the consumer's configuration.
 * @param cwd Project root.
 * @returns Validated project settings.
 */
export function loadConfig(cwd: string): IexUiConfig {
    const configPath = assertRealPathInsideDirectory(cwd, resolveConfigPath(cwd), 'cwd');

    return asIexUiConfig(readJsonFile(configPath));
}

/**
 * Resolves the requested items and their dependencies.
 * @param loaded Loaded registry.
 * @param names Requested item names.
 * @param options Consumer preferences for optional assets. Omit to inspect the published catalog.
 * @returns Items in dependency order, with dependencies first.
 */
export function resolveRegistryItems(
    loaded: LoadedRegistry,
    names: readonly string[],
    options: InstallationOptions = {},
): IexUiRegistryItem[] {
    const visited = new Set<string>();
    const resolved: IexUiRegistryItem[] = [];

    /**
     * Follow the same conditional edges for installation records, files and package dependencies.
     */
    const visit = (name: string): void => {
        if (visited.has(name)) {
            return;
        }

        const original = loaded.itemByName.get(name);

        if (!original) {
            throw new Error(`Unknown registry item: ${name}`);
        }

        visited.add(name);
        const item = installationItem(original, options);

        for (const dependencyName of item.registryDependencies) {
            visit(dependencyName);
        }

        resolved.push(item);
    };

    for (const name of names) {
        visit(name);
    }

    return resolved;
}

/**
 * Reuse file contents and TypeScript parse results during one synchronous registry check with a
 * fixed configuration. Each dependency tree keeps its own destination map.
 */
interface RegistryValidationCache {
    readonly operations: ReadonlyMap<IexUiRegistryFile, InstallOperation>;
    readonly references: ModuleReferenceCache;
}

/**
 * Prepares a copy using paths already checked against the checkout and project boundaries.
 * @param itemName Registry item responsible for this destination.
 * @param destination Project path and the resolved location for the write.
 * @param sourcePath Canonical path to a regular source file.
 * @param sourceContents Reuse bytes read during the current catalog check, if available.
 * @returns An operation whose contents still use the original imports.
 */
function readInstallOperation(
    itemName: string,
    destination: ResolvedTargetPath,
    sourcePath: string,
    sourceContents?: Uint8Array,
): InstallOperation {
    return {
        itemName,
        sourcePath,
        ...destination,
        exists: existsSync(destination.writePath),
        contents: sourceContents ?? readFileSync(sourcePath),
        mode: statSync(sourcePath).mode,
    };
}

/**
 * A broad TypeScript include still compiles a retired parser after its public export disappears.
 * Replace only a previously managed parser with an empty module. Normal update checks then
 * protect local edits and a later opt-in or rollback can restore the exact implementation.
 *
 * @returns No operation for a fresh installation, a local deletion or an unrelated file.
 */
function retiredParser(
    loaded: LoadedRegistry,
    config: IexUiConfig,
    cwd: string,
    managed: Readonly<Record<string, { readonly item: string }>>,
): InstallOperation | undefined {
    const file = loaded.itemByName
        .get('date-picker')
        ?.files.find((entry) => entry.target === naturalDateTarget);
    if (!file) return;
    const destination = resolveTargetPath(cwd, config, file);
    const path = relativePosix(cwd, destination.targetPath);
    if (managed[path]?.item !== 'date-picker' || !isFile(destination.writePath)) return;
    return readInstallOperation(
        'date-picker',
        destination,
        resolveRegistrySourcePath(loaded.rootDir, file),
        Buffer.from(
            '// Set naturalDates to true and run iex-ui update to restore the parser.\nexport {};\n',
        ),
    );
}

/**
 * Plans file writes for the requested items. Reject cycles in this dependency tree before
 * reading source files, while leaving unrelated items available for installation.
 * When a recipe pins its selection, never reopen a verified file or fall back to disk
 * for a missing entry. The checkout may have changed since verification.
 * @param loaded Loaded registry.
 * @param config Project settings.
 * @param cwd Application root.
 * @param itemNames Requested items.
 * @param cache Cache scoped to this checkout, configuration, and working directory.
 * @param managed Previous owners of files already tracked by this application.
 * @returns Planned copy operations.
 */
export function createInstallOperations(
    loaded: LoadedRegistry,
    config: IexUiConfig,
    cwd: string,
    itemNames: readonly string[],
    cache?: RegistryValidationCache,
    managed?: Readonly<Record<string, { readonly item: string }>>,
): InstallOperation[] {
    const items = resolveRegistryItems(loaded, itemNames, config);
    assertAcyclicRegistry(items);
    const operationByTarget = new Map<string, InstallOperation>();
    if (
        managed &&
        config.naturalDates === false &&
        items.some((item) => item.name === 'date-picker')
    ) {
        const parser = retiredParser(loaded, config, cwd, managed);
        if (parser) operationByTarget.set(parser.writePath, parser);
    }

    for (const item of items) {
        for (const file of item.files) {
            const verified = loaded.verifiedSources?.get(file.path);
            if (loaded.verifiedSources && !verified) {
                throw new Error(`Missing verified source for ${file.path}.`);
            }
            const operation =
                cache?.operations.get(file) ??
                readInstallOperation(
                    item.name,
                    resolveTargetPath(cwd, config, file),
                    resolveRegistrySourcePath(loaded.rootDir, file),
                    verified,
                );
            const existingOperation = operationByTarget.get(operation.writePath);

            if (!existingOperation) {
                operationByTarget.set(operation.writePath, operation);
                continue;
            }

            if (!Buffer.from(existingOperation.contents).equals(operation.contents)) {
                throw new Error(
                    `Registry items "${existingOperation.itemName}" and "${item.name}" `
                    + `produce different contents for ${relativePosix(cwd, operation.targetPath)}`,
                );
            }
        }
    }

    return rewriteInstalledImports(
        [...operationByTarget.values()],
        loaded.rootDir,
        cache?.references,
        undefined,
        config,
    );
}

/**
 * Check active destinations for shared files without reading unrelated sources. A broken import in
 * another item must not block this update.
 */
export function resolveRegistryTargetPaths(
    loaded: LoadedRegistry,
    config: IexUiConfig,
    cwd: string,
    itemNames: readonly string[],
): string[] {
    return [
        ...new Set(
            resolveRegistryItems(loaded, itemNames, config).flatMap((item) =>
                item.files.map((file) => resolveTargetPath(cwd, config, file).targetPath),
            ),
        ),
    ];
}

/**
 * Plans one package.json update for all external dependencies. The registry generator uses the
 * same root peerDependencies. Preserve existing declarations in their original sections. Validate
 * the publisher's range before proposing a missing package. Match framework peers to a
 * pinned Angular core even when the app was initialized by an older CLI. A partial mirror
 * must declare every direct dependency, but can omit peers needed only by CDK.
 * @param loaded Loaded registry.
 * @param cwd Application root.
 * @param itemNames Items to install.
 * @param options Same project choices as the source plan. Standalone compatibility checks read
 *   the project's configuration if present.
 * @returns Prepared package.json write.
 */
export function createPackageJsonUpdate(
    loaded: LoadedRegistry,
    cwd: string,
    itemNames: readonly string[],
    options: InstallationOptions = existsSync(resolveConfigPath(cwd)) ? loadConfig(cwd) : {},
): PackageJsonUpdate {
    const items = resolveRegistryItems(loaded, itemNames, options);
    const packageJsonPath = assertRealPathInsideDirectory(cwd, join(cwd, 'package.json'), 'cwd');

    if (!isFile(packageJsonPath)) {
        throw new Error(`Missing client package.json: ${relativePosix(cwd, packageJsonPath)}`);
    }

    const repositoryPackageJsonPath = assertRealPathInsideDirectory(
        loaded.rootDir,
        join(loaded.rootDir, 'package.json'),
        'repository root',
    );
    const packageJson = requireJsonObject(readJsonFile(packageJsonPath), 'client package.json');
    const repositoryPackageJson = requireJsonObject(
        readJsonFile(repositoryPackageJsonPath),
        'repository package.json',
    );
    const peerDependencies = requireStringRecord(
        repositoryPackageJson['peerDependencies'],
        'repository package.json peerDependencies',
    );
    const declaredDependencies = readDeclaredDependencies(packageJson);

    const required = new Map<string, string | undefined>();
    for (const item of items) {
        for (const name of item.dependencies) {
            required.set(name, peerDependencies[name]);
        }
    }
    const angularVersion = [...required.keys()].some((name) => name.startsWith('@angular/'))
        ? assertProjectCompatibility(packageJson, repositoryPackageJson)
        : undefined;
    if (angularVersion && required.has('@angular/cdk')) {
        const tools = requireStringRecord(
            repositoryPackageJson['devDependencies'] ?? {},
            'registry devDependencies',
        );
        for (const peer of CDK_FRAMEWORK_PEERS) {
            if (!required.has(peer)) {
                required.set(peer, peerDependencies[peer] ?? tools[peer] ?? angularVersion);
            }
        }
    }
    const additions: DependencyAddition[] = [];

    for (const dependencyName of [...required.keys()].sort()) {
        const version = required.get(dependencyName);

        if (!version) {
            throw new Error(
                `Registry dependency "${dependencyName}" has no version in repository peerDependencies.`,
            );
        }
        if (!isDependencyRange(version)) {
            throw new Error(`Invalid registry peer dependency range for ${dependencyName}.`);
        }

        const declared = declaredDependencies.get(dependencyName);
        if (declared !== undefined) {
            for (const declaredVersion of declared) {
                assertCompatibleDependency(dependencyName, declaredVersion, version);
            }
            continue;
        }
        additions.push({
            name: dependencyName,
            version: missingDependencyVersion(dependencyName, version, angularVersion),
        });
    }

    const currentDependencies = packageJson['dependencies'] === undefined
        ? {}
        : requireStringRecord(packageJson['dependencies'], 'client package.json dependencies');

    if (additions.length > 0) {
        packageJson['dependencies'] = {
            ...currentDependencies,
            ...Object.fromEntries(additions.map((addition) => [addition.name, addition.version])),
        };
    }

    return {
        targetPath: packageJsonPath,
        contents: `${JSON.stringify(packageJson, null, 2)}\n`,
        mode: statSync(packageJsonPath).mode,
        additions,
    };
}

/**
 * Resolves a registry destination in the application.
 * @param cwd Application root.
 * @param config Project settings.
 * @param file Registry file.
 * @returns The absolute destination and its canonical write path after resolving symlinks.
 */
export function resolveTargetPath(
    cwd: string,
    config: IexUiConfig,
    file: IexUiRegistryFile,
): ResolvedTargetPath {
    assertSafeRelativePath(file.target, `registry file target "${file.target}"`);

    const [topLevel, ...rest] = file.target.split('/');

    switch (topLevel) {
        case 'components':
            return resolveAliasTargetPath(cwd, config.aliases.components, rest, 'components');

        case 'core':
            return resolveAliasTargetPath(cwd, config.aliases.core, rest, 'core');

        case 'utils':
            return resolveAliasTargetPath(cwd, config.aliases.utils, rest, 'utils');

        case 'styles':
            return resolveAliasTargetPath(cwd, config.aliases.styles, rest, 'styles');

        default:
            return resolveAliasTargetPath(cwd, config.aliases.ui, file.target.split('/'), 'ui');
    }
}

interface ResolvedTargetPath {
    readonly targetPath: string;
    readonly writePath: string;
}

/**
 * Checks that a source file belongs to the registry checkout. All read and copy commands,
 * including view-file and add, use this check.
 * @param rootDir Library checkout root.
 * @param file Registry file.
 * @returns Absolute source path.
 */
export function resolveRegistrySourcePath(rootDir: string, file: IexUiRegistryFile): string {
    assertSafeRelativePath(file.path, `registry file path "${file.path}"`);

    const sourcePath = resolve(rootDir, file.path);
    assertInsideDirectory(rootDir, sourcePath, 'registry root');
    const realSourcePath = assertRealPathInsideDirectory(rootDir, sourcePath, 'registry root');

    if (!isFile(realSourcePath)) {
        throw new Error(`Registry source is not a regular file: ${file.path}`);
    }

    return realSourcePath;
}

/**
 * Resolves a destination inside a specific alias. A path such as components/../../package.json
 * could stay inside the project while leaving the alias directory, so check both boundaries.
 * @param cwd Application root.
 * @param aliasPath Configured alias path.
 * @param rest Remaining destination segments.
 * @param aliasName Alias name for diagnostics.
 * @returns The absolute destination and its canonical write path after resolving symlinks.
 */
function resolveAliasTargetPath(
    cwd: string,
    aliasPath: string,
    rest: readonly string[],
    aliasName: keyof IexUiConfig['aliases'],
): ResolvedTargetPath {
    assertSafeRelativePath(aliasPath, `config alias "${aliasName}"`);

    for (const part of rest) {
        assertSafeRelativePath(part, `registry target segment for "${aliasName}"`);
    }

    const aliasRoot = resolveInside(cwd, aliasPath);
    const targetPath = resolve(aliasRoot, ...rest);

    assertInsideDirectory(aliasRoot, targetPath, `config alias "${aliasName}"`);
    assertRealPathInsideDirectory(cwd, targetPath, 'cwd');

    return {
        targetPath,
        writePath: assertRealPathInsideDirectory(aliasRoot, targetPath, `config alias "${aliasName}"`),
    };
}

/**
 * Computes the SHA-256 digest for a single revision of an item. Paths and contents alternate
 * in manifest order, separated by a single null byte. Preserve the original line endings.
 * @param files Source bytes or the exact UTF-8 text embedded in the static catalog.
 * @returns A lowercase hexadecimal digest that a client can reproduce from the item files.
 */
export function registryContentHash(
    files: readonly { readonly path: string; readonly content: string | Uint8Array }[],
): string {
    const digest = createHash('sha256');
    for (const [index, file] of files.entries()) {
        if (index > 0) digest.update('\0');
        digest.update(file.path).update('\0').update(file.content);
    }
    return digest.digest('hex');
}

/**
 * Checks the source revision before any imports are rewritten for the consumer.
 * @param item Validated item with a declared checksum.
 * @param sources Publisher's sources before rewriting imports.
 * @throws If a file is missing or the SHA-256 digest differs from the manifest.
 */
export function assertRegistryItemHash(
    item: IexUiRegistryItem,
    sources: ReadonlyMap<string, Uint8Array>,
): void {
    const files = item.files.map(({ path }) => {
        const content = sources.get(path);
        if (!content) throw new Error('Missing registry file ' + path);
        return { path, content };
    });
    if (registryContentHash(files) !== item.meta?.['contentHash']) {
        throw new Error('Registry contentHash mismatch for ' + item.name);
    }
}

/**
 * Checks the registry, project settings, and file system together.
 * @param rootDir Library root.
 * @param cwd Project to validate.
 * @param verifySourceHashes Compare declared hashes with source bytes during registry health
 *   checks.
 * @param catalog Use the same manifest for dependency analysis and file validation in one check.
 * @returns All issues found.
 */
export function validateWorkspace(
    rootDir: string,
    cwd: string,
    verifySourceHashes = false,
    catalog?: IexUiRegistry,
): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const sources = new Map<string, Uint8Array>();
    const operations = new Map<IexUiRegistryFile, InstallOperation>();
    const indexPath = assertRealPathInsideDirectory(
        rootDir,
        join(rootDir, 'registry/index.json'),
        'repository root',
    );
    const configPath = assertRealPathInsideDirectory(cwd, resolveConfigPath(cwd), 'cwd');
    const registryJson = catalog ?? readJsonFile(
        assertRealPathInsideDirectory(rootDir, join(rootDir, 'registry/registry.json'), 'repository root'),
    );
    const indexJson = readJsonFile(indexPath);
    const configJson = existsSync(configPath) ? readJsonFile(configPath) : null;
    const registryValidation = validateIexUiRegistry(registryJson);
    let config: IexUiConfig | null = null;

    for (const error of registryValidation.errors) {
        issues.push({ scope: 'registry', message: error });
    }

    if (!configJson) {
        issues.push({ scope: 'config', message: `Missing config: ${relativePosix(cwd, configPath)}` });
    } else {
        const configValidation = validateIexUiConfig(configJson);

        for (const error of configValidation.errors) {
            issues.push({ scope: 'config', message: error });
        }

        if (configValidation.ok) {
            config = asIexUiConfig(configJson);
        }
    }

    if (!registryValidation.ok) {
        return issues;
    }

    const registry = asIexUiRegistry(registryJson);
    const itemNames = new Set<string>();

    for (const item of registry.items) {
        if (itemNames.has(item.name)) {
            issues.push({ scope: 'integrity', message: `Duplicate registry item: ${item.name}` });
        }

        itemNames.add(item.name);

        const itemPath = join(rootDir, 'registry/items', `${item.name}.json`);

        if (!isFile(itemPath)) {
            issues.push({ scope: 'filesystem', message: `Missing registry item file: ${relativePosix(rootDir, itemPath)}` });
        } else {
            const itemJson = readJsonFile(assertRealPathInsideDirectory(rootDir, itemPath, 'repository root'));
            const itemValidation = validateIexUiRegistry({
                name: registry.name,
                homepage: registry.homepage,
                version: registry.version,
                framework: registry.framework,
                items: [itemJson],
            });

            for (const error of itemValidation.errors) {
                issues.push({ scope: 'registry', message: `${relativePosix(rootDir, itemPath)}: ${error}` });
            }

            if (JSON.stringify(itemJson) !== JSON.stringify(item)) {
                issues.push({
                    scope: 'integrity',
                    message: `${relativePosix(rootDir, itemPath)} must match registry/registry.json item "${item.name}"`,
                });
            }
        }

        for (const dependencyName of item.registryDependencies) {
            if (!itemNames.has(dependencyName) && !registry.items.some((candidate) => candidate.name === dependencyName)) {
                issues.push({
                    scope: 'integrity',
                    message: `Item "${item.name}" depends on unknown registry item "${dependencyName}"`,
                });
            }
        }

        const verifyHash = verifySourceHashes && item.meta?.['contentHash'] !== undefined;
        for (const file of item.files) {
            let sourcePath: string | undefined;
            try {
                sourcePath = resolveRegistrySourcePath(rootDir, file);
                if ((verifyHash || config) && !sources.has(file.path)) {
                    sources.set(file.path, readFileSync(sourcePath));
                }
            } catch (error) {
                issues.push({
                    scope: 'filesystem',
                    message: error instanceof Error ? error.message : String(error),
                });
            }

            if (config) {
                try {
                    const destination = resolveTargetPath(cwd, config, file);
                    const contents = sources.get(file.path);
                    if (sourcePath && contents) {
                        operations.set(file, readInstallOperation(item.name, destination, sourcePath, contents));
                    }
                } catch (error) {
                    issues.push({
                        scope: 'filesystem',
                        message: error instanceof Error ? error.message : String(error),
                    });
                }
            }
        }

        // The file system check already reported this missing source.
        if (verifyHash && item.files.every((file) => sources.has(file.path))) {
            try {
                assertRegistryItemHash(item, sources);
            } catch (error) {
                issues.push({
                    scope: 'integrity',
                    message: error instanceof Error ? error.message : String(error),
                });
            }
        }
    }

    if (Array.isArray(indexJson)) {
        if (!isDeepStrictEqual(indexJson, registry.items)) {
            issues.push({
                scope: 'integrity',
                message: 'registry/index.json must match registry/registry.json item contents and order',
            });
        }
    } else {
        issues.push({ scope: 'registry', message: 'registry/index.json must be an array' });
    }

    if (config) {
        for (const aliasPath of Object.values(config.aliases)) {
            const resolvedAliasPath = resolve(cwd, aliasPath);

            try {
                assertSafeRelativePath(aliasPath, `config alias "${aliasPath}"`);
                assertInsideDirectory(cwd, resolvedAliasPath, 'cwd');
            } catch (error) {
                issues.push({
                    scope: 'config',
                    message: error instanceof Error ? error.message : String(error),
                });
            }
        }

        // Validate imports for each item in isolation. Installing everything together can hide a
        // missing dependency supplied by a neighboring component.
        const loaded: LoadedRegistry = {
            rootDir,
            registry,
            itemByName: new Map(registry.items.map((item) => [item.name, item])),
        };
        const cache: RegistryValidationCache = {
            operations,
            references: new Map(),
        };
        for (const item of registry.items) {
            try {
                createInstallOperations(loaded, config, cwd, [item.name], cache);
            } catch (error) {
                issues.push({
                    scope: 'integrity',
                    message: `${item.name}: ${error instanceof Error ? error.message : String(error)}`,
                });
            }
        }
    }

    return issues;
}

/**
 * Locates a template's configuration.
 * @param rootDir Library root.
 * @param templateName Template name.
 * @returns Absolute configuration path.
 */
export function resolveTemplateConfigPath(rootDir: string, templateName: string): string {
    return join(rootDir, 'templates', templateName, 'iex-ui.config.json');
}

/**
 * Checks for a template configuration.
 * @param rootDir Library root.
 * @param templateName Template name.
 */
export function assertTemplateExists(rootDir: string, templateName: string): void {
    const templateConfigPath = resolveTemplateConfigPath(rootDir, templateName);

    if (!isFile(templateConfigPath)) {
        throw new Error(`Unknown template: ${templateName}`);
    }
}

/** Validates optional metadata before using it in search results or output. */
function itemSelectors(item: IexUiRegistryItem): readonly string[] {
    const value = item.meta?.['selectors'];
    return value === undefined ? [] : requireStringArray(value, `${item.name} selectors`);
}

/** Summarizes a catalog entry for terminal output. */
export function formatItemLine(item: IexUiRegistryItem): string {
    const names = itemSelectors(item);
    const selectors = names.length > 0 ? ` selectors=${names.join(',')}` : '';

    return `${item.name} ${item.type} files=${item.files.length} deps=${item.registryDependencies.length}${selectors}`;
}

/**
 * Cache normalized fields for the lifetime of this registry snapshot. A new registry gets an
 * independent index.
 */
const searches = new WeakMap<IexUiRegistry, (query: string) => IexUiRegistryItem[]>();

/**
 * Searches names, titles, summaries, aliases, and Angular selectors.
 * @param registry Current registry snapshot.
 * @param query Query in any supported language.
 * @returns Original items ordered by relevance.
 */
export function searchItems(registry: IexUiRegistry, query: string): IexUiRegistryItem[] {
    let search = searches.get(registry);
    if (!search) {
        const find = createCatalogSearch(registry.items.map((item) => ({
            item,
            name: item.name,
            title: item.title,
            description: item.description,
            selectors: itemSelectors(item),
            aliases: requireStringArray(item.meta?.['aliases'] ?? [], item.name + ' aliases'),
        })));
        search = (term: string): IexUiRegistryItem[] => find(term).map((entry) => entry.item);
        searches.set(registry, search);
    }
    return search(query);
}
