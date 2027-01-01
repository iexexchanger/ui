import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import type * as TypeScript from 'typescript';
import type * as Postcss from 'postcss';
import {
    asIexUiConfig,
    DEFAULT_IMPORT_PREFIX,
    getTheme,
    isImportPrefix,
    serializeThemeSource,
    type IexUiConfig,
} from '@iexexchanger/iex-ui-schema';
import {
    assertCompatibleDependency,
    assertProjectCompatibility,
    CDK_FRAMEWORK_PEERS,
    isDependencyRange,
    missingDependencyVersion,
    readDeclaredDependencies,
} from './compatibility.js';
import { assertRealPathInsideDirectory, formatRelativeImport, readJsonFile, relativePosix, type AtomicWrite } from './fs.js';
import { extendCompilerOptions } from './compiler-options.js';
import { planInstallation } from './installation.js';
import { requireJsonObject, requireNonEmptyString, requireStringArray, type JsonObject } from './json.js';
import { loadRegistry } from './registry.js';
import { replacePalette } from './theme.js';

const require = createRequire(import.meta.url);
const CONFIG_SCHEMA_PATH = '.iex-ui/config.schema.json';
const LOCALIZE_PACKAGE = '@angular/localize';
const POSTCSS_PLUGIN = '@tailwindcss/postcss';
const CDK_OVERLAY_STYLE = '@angular/cdk/overlay-prebuilt.css';
const EXECUTABLE_POSTCSS_CONFIGS = [
    '.postcssrc', '.postcssrc.js', '.postcssrc.cjs', '.postcssrc.mjs',
    'postcss.config.js', 'postcss.config.cjs', 'postcss.config.mjs',
] as const;
const SETUP_DEPENDENCIES = [
    ['@angular/cdk', 'dependencies'],
    [LOCALIZE_PACKAGE, 'dependencies'],
    ['tailwindcss', 'devDependencies'],
    [POSTCSS_PLUGIN, 'devDependencies'],
    ['postcss', 'devDependencies'],
] as const;

/**
 * Keep the resolved application name and its compiler paths together. A single application
 * is selected implicitly, while several candidates require an explicit project name.
 */
interface AngularApplication {
    readonly name: string;
    readonly workspace: JsonObject;
    readonly buildOptions: JsonObject;
    readonly configurationOptions: readonly JsonObject[];
    readonly tsConfigPaths: readonly string[];
}

type ProjectPath = (relativePath: string) => string;

/**
 * Resolve setup and inspection paths against the same workspace, including symlink checks.
 */
function workspacePaths(cwd: string): ProjectPath {
    return (path: string): string => assertRealPathInsideDirectory(cwd, join(cwd, path));
}

/** Parse JSON with comments using TypeScript's own parser. */
function readConfigObject(path: string): JsonObject {
    const ts = require('typescript') as typeof TypeScript;
    const parsed = ts.parseConfigFileTextToJson(path, readFileSync(path, 'utf8'));
    if (parsed.error) {
        throw new Error(`Invalid configuration: ${path}`);
    }

    return requireJsonObject(parsed.config, path);
}

/** Plan a write for the shared CLI transaction. */
function jsonWrite(targetPath: string, contents: unknown): AtomicWrite {
    return { targetPath, contents: `${JSON.stringify(contents, null, 2)}\n` };
}

/**
 * Selects a single app regardless of project order in angular.json. Check every explicit tsconfig
 * before writing. Angular inherits omitted options from the base configuration, but a complete
 * named configuration can also stand alone. An installation without a project selection
 * must leave other applications alone, while init requires an unambiguous choice.
 * @param projectPath Path resolver scoped to the workspace.
 * @param projectName Required when the workspace contains multiple applications.
 * @returns The resolved application name and build, or undefined for an ambiguous choice.
 */
function selectApplication(
    projectPath: ProjectPath,
    projectName: string | undefined,
): AngularApplication | undefined {
    const workspace = readConfigObject(projectPath('angular.json'));
    const projects = requireJsonObject(workspace['projects'], 'angular.json projects');
    const applications = Object.entries(projects)
        .map(([name, value]): [string, JsonObject] => [name, requireJsonObject(value, `Angular project ${name}`)])
        .filter(([, project]) => project['projectType'] === 'application');
    const selected = projectName === undefined
        ? (applications.length === 1 ? applications[0] : undefined)
        : applications.find(([name]) => name === projectName);

    if (!selected) {
        if (projectName === undefined) return undefined;
        throw new Error('Select an Angular application with --project <name>.');
    }

    const [name, project] = selected;
    const targets = requireJsonObject(project['architect'] ?? project['targets'], 'Angular targets');
    const build = requireJsonObject(targets['build'], 'Angular build target');
    const buildOptions = requireJsonObject(
        build['options'] === undefined ? {} : build['options'],
        'Angular build options',
    );
    build['options'] = buildOptions;
    const configurations = requireJsonObject(
        build['configurations'] === undefined ? {} : build['configurations'],
        'Angular build configurations',
    );
    const configurationOptions: JsonObject[] = [];
    const tsConfigPaths = new Set<string>();

    if (buildOptions['tsConfig'] !== undefined) {
        const tsConfig = requireNonEmptyString(buildOptions['tsConfig'], 'Angular build tsConfig');
        tsConfigPaths.add(projectPath(tsConfig));
    }

    for (const [name, value] of Object.entries(configurations)) {
        const options = requireJsonObject(value, `Angular build configuration "${name}"`);
        configurationOptions.push(options);
        if (options['tsConfig'] !== undefined) {
            const configurationTsConfig = requireNonEmptyString(
                options['tsConfig'],
                `Angular build configuration "${name}" tsConfig`,
            );
            tsConfigPaths.add(projectPath(configurationTsConfig));
        }
    }

    if (tsConfigPaths.size === 0) {
        throw new Error('Angular build tsConfig is required in options or a build configuration.');
    }

    return {
        name,
        workspace,
        buildOptions,
        configurationOptions,
        tsConfigPaths: [...tsConfigPaths],
    };
}

/**
 * Check whether a generated mapping is missing or already resolves to this directory.
 * A competing mapping can silently redirect other parts of the consumer application.
 *
 * @throws If an existing key points elsewhere or provides fallback destinations.
 */
function needsImportPath(
    paths: Record<string, string[]>,
    alias: string,
    target: string,
    tsConfigPath: string,
): boolean {
    const current = paths[alias];
    if (current && (current.length !== 1 || current[0] !== target)) {
        throw new Error(
            `Conflicting TypeScript mapping for ${alias} in ${tsConfigPath}. ` +
                'Choose a different importPrefix or resolve the existing mapping.',
        );
    }
    return !current;
}

/**
 * Load inherited settings without enumerating application source files. TypeScript inherits
 * paths as a whole, so rebase the effective map before writing it to a child configuration.
 */
function readCompilerPaths(tsConfigPath: string): {
    paths: Record<string, string[]>;
    base: string;
    types: readonly string[];
} {
    const ts: typeof TypeScript = require('typescript');
    const parsed = ts.getParsedCommandLineOfConfigFile(
        tsConfigPath,
        {},
        {
            ...ts.sys,
            readDirectory: () => [],
            onUnRecoverableConfigFileDiagnostic: () => {
                throw new Error('Cannot resolve the inherited TypeScript configuration.');
            },
        },
    );
    if (!parsed) {
        throw new Error('Cannot resolve TypeScript configuration.');
    }
    // Empty projects can lack source files. Invalid options or broken inheritance must still cause
    // init to fail.
    const configurationError = parsed.errors.find((diagnostic) => diagnostic.code !== 18003);
    if (configurationError) {
        throw new Error(ts.flattenDiagnosticMessageText(configurationError.messageText, '\n'));
    }

    const inheritedPathsBase = parsed.options['pathsBasePath'];
    const previousBase = parsed.options.baseUrl
        ?? (typeof inheritedPathsBase === 'string' ? inheritedPathsBase : dirname(tsConfigPath));
    const nextBase = parsed.options.baseUrl ?? dirname(tsConfigPath);
    const paths: Record<string, string[]> = Object.fromEntries(
        Object.entries(parsed.options.paths ?? {}).map(([alias, values]) => [
            alias,
            values.map((value) => `./${relativePosix(nextBase, resolve(previousBase, value))}`),
        ]),
    );

    return { paths, base: nextBase, types: parsed.options.types ?? [] };
}

/**
 * Build prefix-independent suffixes once per configuration. The root wildcard covers
 * integrations. A bare utils import also needs its barrel when utilities live elsewhere.
 */
function importTargets(
    config: IexUiConfig,
    projectPath: ProjectPath,
    base: string,
): Map<string, string> {
    const targets = new Map<string, string>();
    for (const [alias, directory] of Object.entries(config.aliases)) {
        const suffix = alias === 'ui' ? '' : '/' + alias;
        const target = projectPath(directory);
        targets.set(suffix + '/*', './' + relativePosix(base, join(target, '*')));
        if (alias === 'utils') {
            targets.set(suffix, './' + relativePosix(base, join(target, 'index.ts')));
        }
    }
    return targets;
}

/**
 * Include earlier prefixes still in use during gradual migration. Accept only complete
 * matching mappings, so an unrelated library with a similar name cannot mark an item used.
 */
export function configuredImportPrefixes(
    cwd: string,
    config: IexUiConfig,
    projectName?: string,
): readonly string[] {
    const prefixes = new Set([config.importPrefix ?? DEFAULT_IMPORT_PREFIX]);
    const projectPath = workspacePaths(cwd);
    for (const path of applicationTypeScriptPaths(cwd, projectName)) {
        const { paths, base } = readCompilerPaths(path);
        const targets = [...importTargets(config, projectPath, base)];
        for (const key of Object.keys(paths)) {
            if (!key.endsWith('/*')) continue;
            const prefix = key.slice(0, -2);
            if (!isImportPrefix(prefix) || prefixes.has(prefix)) continue;
            const matches = targets.every(([suffix, target]) => {
                const values = paths[prefix + suffix];
                return values?.length === 1 && values[0] === target;
            });
            if (matches) prefixes.add(prefix);
        }
    }
    return [...prefixes].sort((a, b) => b.length - a.length);
}

/**
 * Only init installs localization types. Ordinary installs skip writes when the effective
 * mappings already match, even if the developer has reformatted a JSONC file.
 */
function configureTypeScript(
    config: IexUiConfig,
    projectPath: ProjectPath,
    tsConfigPath: string,
    mode: 'init' | 'paths',
): AtomicWrite[] {
    const { paths, base, types } = readCompilerPaths(tsConfigPath);
    const additions: Record<string, string[]> = {};
    const root = config.importPrefix ?? DEFAULT_IMPORT_PREFIX;
    for (const [suffix, target] of importTargets(config, projectPath, base)) {
        const key = root + suffix;
        if (needsImportPath(paths, key, target, tsConfigPath)) additions[key] = [target];
    }
    const nextTypes =
        mode === 'init' && !types.includes(LOCALIZE_PACKAGE)
            ? [...types, LOCALIZE_PACKAGE]
            : undefined;
    if (!nextTypes && !Object.keys(additions).length) return [];
    return [extendCompilerOptions(tsConfigPath, { ...paths, ...additions }, additions, nextTypes)];
}

/**
 * Resolve the build once for both CLI and assistant reports. A catalog checkout or a
 * project with no Angular workspace has no selected application or compiler paths.
 */
export function applicationBuild(
    cwd: string,
    projectName?: string,
): Pick<AngularApplication, 'name' | 'tsConfigPaths'> | undefined {
    const projectPath = workspacePaths(cwd);
    if (!existsSync(projectPath('angular.json'))) return undefined;
    return selectApplication(projectPath, projectName);
}

/**
 * Restrict updates and rollback to the same build reported by info. A workspace with
 * multiple applications needs --project to opt into changes outside init.
 */
export function applicationTypeScriptPaths(cwd: string, projectName?: string): readonly string[] {
    return applicationBuild(cwd, projectName)?.tsConfigPaths ?? [];
}

/**
 * Reconcile explicit import settings inside the installation transaction. Older configurations
 * without importPrefix retain their original init-only setup behavior.
 */
export function planImportPaths(
    cwd: string,
    config: IexUiConfig,
    projectName?: string,
): AtomicWrite[] {
    if (config.importPrefix === undefined) return [];
    const projectPath = workspacePaths(cwd);
    const writes = applicationTypeScriptPaths(cwd, projectName).flatMap((path) =>
        configureTypeScript(config, projectPath, path, 'paths'),
    );
    return changedWrites(writes);
}

/**
 * Prepare the extra workspace-level aliases for components.json. Angular builds can override
 * the entire paths map, so verify the selected application's own settings before exposing
 * a mapping at the root. Only a registry connection preview may schedule that shared write.
 *
 * @throws If the workspace is ambiguous, init is incomplete or an alias points elsewhere.
 */
export function planRootImportPaths(
    cwd: string,
    config: IexUiConfig,
    projectName?: string,
): AtomicWrite[] {
    const projectPath = workspacePaths(cwd);
    const root = projectPath('tsconfig.json');
    const applications = applicationTypeScriptPaths(cwd, projectName);
    if (!applications.length) {
        throw new Error('Run init in an Angular workspace and select one app with --project.');
    }
    for (const path of applications) {
        if (path !== root && configureTypeScript(config, projectPath, path, 'paths').length) {
            throw new Error(
                'Run init for the selected application before configuring components.json.',
            );
        }
    }
    return changedWrites(configureTypeScript(config, projectPath, root, 'paths'));
}

/** Extracts a CSS directive path, including the @import url("...") form. */
function cssSpecifier(parameters: string): string | null {
    return parameters.match(/^(?:url\(\s*)?(['"])(.*?)\1/)?.[2] ?? null;
}

/**
 * Parse live CSS directives and prepare a single stylesheet write. When a preset is selected,
 * check the existing managed theme before committing any of the project setup changes.
 *
 * @throws If an edited palette would be overwritten by a preset.
 */
function configureStylesheet(
    config: IexUiConfig,
    projectPath: ProjectPath,
    preset?: string,
): AtomicWrite {
    const postcss = require('postcss') as typeof Postcss;
    const cssPath = projectPath(config.tailwind.css);
    const cssDirectory = dirname(cssPath);
    const currentCss = existsSync(cssPath) ? readFileSync(cssPath, 'utf8') : '';
    const stylesheet = postcss.parse(currentCss, { from: cssPath });
    const installedImports = new Set<string>();
    const installedSources = new Set<string>();

    stylesheet.walkAtRules((rule) => {
        const specifier = cssSpecifier(rule.params);
        // A nested directive cannot load global application styles.
        if (rule.parent !== stylesheet || specifier === null) {
            return;
        }
        if (rule.name === 'import') {
            installedImports.add(specifier);
        } else if (rule.name === 'source') {
            installedSources.add(specifier);
        }
    });

    const requiredImports = [
        'tailwindcss',
        formatRelativeImport(relativePosix(cssDirectory, projectPath(`${config.aliases.styles}/foundation.css`))),
    ];
    const importLines = requiredImports
        .filter((specifier) => !installedImports.has(specifier))
        .map((specifier) => `@import ${JSON.stringify(specifier)};`);
    const sourceLines = [...new Set(Object.values(config.aliases))]
        .map((directory) => formatRelativeImport(relativePosix(cssDirectory, projectPath(directory))))
        .filter((specifier) => !installedSources.has(specifier))
        .map((specifier) => `@source ${JSON.stringify(specifier)};`);
    const prefix = importLines.length > 0 ? `${importLines.join('\n')}\n` : '';
    const suffix = sourceLines.length > 0 ? `\n${sourceLines.join('\n')}\n` : '';

    const contents = `${prefix}${currentCss}${suffix}`;
    if (preset === undefined) {
        return { targetPath: cssPath, contents };
    }
    const palette = replacePalette(contents, serializeThemeSource(getTheme(preset), 'css'));
    if (palette.conflict) {
        throw new Error('Local theme conflict. Review the managed palette before running init.');
    }
    return { targetPath: cssPath, contents: palette.contents };
}

/**
 * Adds UI styles and localization to base options or explicit overrides. Angular replaces whole
 * arrays, so extend each override separately. Leave omitted fields inherited when configurations
 * combine. Let Angular resolve CDK through the package manager, including Yarn Plug'n'Play.
 * Migrate the old node_modules path only for PnP. Keep the position, injection setting
 * and bundle name of any existing overlay entry.
 * @param options Options to edit on the app or a named build.
 * @param config Validated UI installation paths.
 * @param scope Base options need both fields. Overrides need only the fields they declare.
 * @param workspaceRoot Workspace root for comparing absolute and relative paths.
 */
function configureBuildOptions(
    options: JsonObject,
    config: IexUiConfig,
    scope: 'base' | 'override',
    workspaceRoot: string,
): void {
    if (scope === 'base' || options['styles'] !== undefined) {
        const currentStyles = options['styles'] === undefined ? [] : options['styles'];
        if (!Array.isArray(currentStyles)) {
            throw new Error('Angular build styles must be an array.');
        }

        const legacyOverlay = resolve(workspaceRoot, 'node_modules', CDK_OVERLAY_STYLE);
        const overlay = resolve(workspaceRoot, CDK_OVERLAY_STYLE);
        const inputs = new Set<string>();
        const styles: unknown[] = [];
        for (const entry of currentStyles) {
            const style = typeof entry === 'string' ? entry : requireJsonObject(entry, 'Angular style');
            const input = typeof style === 'string' ? style : requireNonEmptyString(style['input'], 'Angular style input');
            const path = resolve(workspaceRoot, input);
            if (path !== legacyOverlay) {
                inputs.add(path);
                styles.push(style);
                continue;
            }

            inputs.add(overlay);
            if (process.versions['pnp'] || existsSync(join(workspaceRoot, '.pnp.cjs'))) {
                styles.push(typeof style === 'string' ? CDK_OVERLAY_STYLE : { ...style, input: CDK_OVERLAY_STYLE });
            } else {
                styles.push(style);
            }
        }
        const requiredStyles = [
            CDK_OVERLAY_STYLE,
            `${config.aliases.styles}/index.scss`,
            config.tailwind.css,
        ];
        for (const entry of requiredStyles) {
            const identity = resolve(workspaceRoot, entry);
            if (!inputs.has(identity)) {
                styles.push(entry);
                inputs.add(identity);
            }
        }
        options['styles'] = styles;
    }

    if (scope === 'base' || options['polyfills'] !== undefined) {
        const currentPolyfills = options['polyfills'] === undefined ? [] : options['polyfills'];
        const polyfills = typeof currentPolyfills === 'string'
            ? [currentPolyfills]
            : requireStringArray(currentPolyfills, 'Angular polyfills');
        options['polyfills'] = [...new Set([...polyfills, `${LOCALIZE_PACKAGE}/init`])];
    }
}

/** Preserve other plugins and existing Tailwind settings. */
function configurePostcss(projectPath: ProjectPath): AtomicWrite {
    const executable = EXECUTABLE_POSTCSS_CONFIGS.find((name) => existsSync(projectPath(name)));
    if (executable) {
        throw new Error(
            `Review ${executable} and configure ${POSTCSS_PLUGIN} before init; `
            + 'automatic replacement of executable config is unsupported.',
        );
    }

    const existing = ['.postcssrc.json', 'postcss.config.json'].filter((name) => existsSync(projectPath(name)));
    if (existing.length > 1) {
        throw new Error('Multiple PostCSS configurations found. Keep one configuration before init.');
    }

    const postcssPath = projectPath(existing[0] ?? '.postcssrc.json');
    const postcss = existsSync(postcssPath) ? readConfigObject(postcssPath) : {};
    const plugins = requireJsonObject(postcss['plugins'] ?? {}, 'PostCSS plugins');
    const tailwindOptions = plugins[POSTCSS_PLUGIN] ?? {};
    postcss['plugins'] = { ...plugins, [POSTCSS_PLUGIN]: requireJsonObject(tailwindOptions, POSTCSS_PLUGIN) };

    return jsonWrite(postcssPath, postcss);
}

/**
 * Preserve every declared dependency. When the application pins Angular core, also plan the
 * required CDK peers so the first package manager install can resolve the entire framework.
 * @param rootDir Local registry root.
 * @param projectPath Path resolver scoped to the application.
 * @returns Planned package.json write for the shared transaction.
 */
function configureDependencies(rootDir: string, projectPath: ProjectPath): AtomicWrite {
    const packagePath = projectPath('package.json');
    const packageJson = requireJsonObject(readJsonFile(packagePath), 'package.json');
    const repository = requireJsonObject(readJsonFile(join(rootDir, 'package.json')), 'registry package.json');
    const peers = requireJsonObject(repository['peerDependencies'], 'registry peerDependencies');
    const dev = requireJsonObject(repository['devDependencies'], 'registry devDependencies');
    const angularVersion = assertProjectCompatibility(packageJson, repository, true);
    const declared = readDeclaredDependencies(packageJson);
    const packages = new Map<string, string>(SETUP_DEPENDENCIES);
    if (angularVersion) {
        for (const peer of CDK_FRAMEWORK_PEERS) {
            packages.set(peer, 'dependencies');
        }
    }
    for (const [name, section] of packages) {
        const required = requireNonEmptyString(
            peers[name] ?? dev[name],
            `registry dependency ${name}`,
        );
        if (!isDependencyRange(required)) {
            throw new Error(`Invalid registry dependency range for ${name}.`);
        }
        const current = declared.get(name);
        if (current) {
            for (const version of current) {
                assertCompatibleDependency(name, version, required);
            }
        } else {
            const dependencies = requireJsonObject(
                packageJson[section] ?? {},
                `package.json ${section}`,
            );
            const version = missingDependencyVersion(name, required, angularVersion);
            packageJson[section] = { ...dependencies, [name]: version };
        }
    }

    return jsonWrite(packagePath, packageJson);
}

/**
 * Plans initialization as a single transaction. Repeat runs preserve user settings. An empty
 * directory needs only the configuration and local schema until an app is added. For an existing
 * app, include all builds and their TypeScript configurations under the same import prefix.
 * @param rootDir Checkout with registry sources and dependency versions.
 * @param cwd Workspace root that bounds all writes.
 * @param template Initial configuration for a new installation.
 * @param projectName Selected application in a multi-app workspace.
 * @param preset Optional built-in palette for the selected application stylesheet.
 * @returns Only changed files, ready to commit together.
 */
export function createProjectSetup(
    rootDir: string,
    cwd: string,
    template: unknown,
    projectName?: string,
    preset?: string,
): AtomicWrite[] {
    const projectPath = workspacePaths(cwd);
    const configPath = projectPath('iex-ui.config.json');
    const config = asIexUiConfig(existsSync(configPath) ? readJsonFile(configPath) : template);
    const writes = [
        jsonWrite(projectPath(CONFIG_SCHEMA_PATH), readJsonFile(join(rootDir, 'registry/schema/iex-ui-config.schema.json'))),
        jsonWrite(configPath, { ...config, $schema: `./${CONFIG_SCHEMA_PATH}` }),
    ];
    const angularPath = projectPath('angular.json');
    if (!existsSync(angularPath)) {
        if (preset !== undefined) {
            throw new Error('Create the Angular workspace before using init --preset.');
        }
        return changedWrites(writes);
    }

    const application = selectApplication(projectPath, projectName);
    if (!application) throw new Error('Select an Angular application with --project <name>.');
    const dependencies = configureDependencies(rootDir, projectPath);
    const foundation = planInstallation(loadRegistry(rootDir), config, cwd, ['styles'], 'add');
    if (foundation.files.some((file) => file.action === 'conflict')) {
        throw new Error('Existing UI styles differ. Run add styles --dry-run to review before init.');
    }
    const cssPath = projectPath(config.tailwind.css);
    if (foundation.files.some((file) => file.operation.writePath === cssPath)) {
        throw new Error('tailwind.css must point to an application stylesheet, separate from installed UI styles.');
    }

    for (const file of foundation.files) {
        if (file.action === 'create') {
            const { operation } = file;
            writes.push({ targetPath: operation.writePath, contents: operation.contents, mode: operation.mode });
        }
    }
    configureBuildOptions(application.buildOptions, config, 'base', cwd);
    for (const options of application.configurationOptions) {
        configureBuildOptions(options, config, 'override', cwd);
    }
    writes.push(
        foundation.manifestWrite,
        ...application.tsConfigPaths.flatMap((path) =>
            configureTypeScript(config, projectPath, path, 'init'),
        ),
        configureStylesheet(config, projectPath, preset),
        configurePostcss(projectPath),
        dependencies,
        jsonWrite(angularPath, application.workspace),
    );

    return changedWrites(writes);
}

/**
 * Leave identical files and their timestamps alone. Preserve permissions on existing configuration
 * files.
 */
function changedWrites(writes: readonly AtomicWrite[]): AtomicWrite[] {
    return writes.flatMap((write): AtomicWrite[] => {
        if (!existsSync(write.targetPath)) {
            return [write];
        }
        if (readFileSync(write.targetPath).equals(Buffer.from(write.contents))) {
            return [];
        }

        return [{ ...write, mode: write.mode ?? statSync(write.targetPath).mode }];
    });
}
