import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import type * as TypeScript from 'typescript';
import type * as Postcss from 'postcss';
import { asIexUiConfig, type IexUiConfig } from '@iexexchanger/iex-ui-schema';
import {
    assertCompatibleDependency,
    assertProjectCompatibility,
    isDependencyRange,
    readDeclaredDependencies,
} from './compatibility.js';
import { assertRealPathInsideDirectory, formatRelativeImport, readJsonFile, relativePosix, type AtomicWrite } from './fs.js';
import { planInstallation } from './installation.js';
import { requireJsonObject, requireNonEmptyString, requireStringArray, type JsonObject } from './json.js';
import { loadRegistry } from './registry.js';

const require = createRequire(import.meta.url);
const CONFIG_SCHEMA_PATH = '.iex-ui/config.schema.json';
const LOCALIZE_PACKAGE = '@angular/localize';
const POSTCSS_PLUGIN = '@tailwindcss/postcss';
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
 * Holds only the selected Angular app and its build configurations. Deduplicate explicit
 * TypeScript configurations and include the base file when present.
 */
interface AngularApplication {
    readonly workspace: JsonObject;
    readonly buildOptions: JsonObject;
    readonly configurationOptions: readonly JsonObject[];
    readonly tsConfigPaths: readonly string[];
}

type ProjectPath = (relativePath: string) => string;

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
 * named configuration can also stand alone.
 * @param projectPath Path resolver scoped to the workspace.
 * @param projectName Required when the workspace contains multiple applications.
 * @returns Base options, named builds, and distinct tsconfig paths.
 */
function selectApplication(projectPath: ProjectPath, projectName: string | undefined): AngularApplication {
    const workspace = readConfigObject(projectPath('angular.json'));
    const projects = requireJsonObject(workspace['projects'], 'angular.json projects');
    const applications = Object.entries(projects)
        .map(([name, value]): [string, JsonObject] => [name, requireJsonObject(value, `Angular project ${name}`)])
        .filter(([, project]) => project['projectType'] === 'application');
    const selected = projectName === undefined
        ? (applications.length === 1 ? applications[0] : undefined)
        : applications.find(([name]) => name === projectName);

    if (!selected) {
        throw new Error('Select an Angular application with --project <name>.');
    }

    const [, project] = selected;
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

    return { workspace, buildOptions, configurationOptions, tsConfigPaths: [...tsConfigPaths] };
}

/**
 * TypeScript inherits paths as a whole. Rebase existing mappings when writing them to the child
 * config so they still resolve to the same files. Preserve inherited environment types when types
 * is omitted.
 */
function configureTypeScript(
    config: IexUiConfig,
    projectPath: ProjectPath,
    tsConfigPath: string,
): AtomicWrite {
    const ts = require('typescript') as typeof TypeScript;
    const tsConfig = readConfigObject(tsConfigPath);
    const compiler = requireJsonObject(tsConfig['compilerOptions'] ?? {}, 'compilerOptions');
    const parsed = ts.getParsedCommandLineOfConfigFile(tsConfigPath, {}, {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: () => {
            throw new Error('Cannot resolve the inherited TypeScript configuration.');
        },
    });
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

    for (const [alias, directory] of Object.entries(config.aliases)) {
        const prefix = alias === 'ui' ? '@ui' : `@ui/${alias}`;
        const target = `./${relativePosix(nextBase, projectPath(directory))}`;
        paths[`${prefix}/*`] = [`${target}/*`];
        if (alias === 'utils') {
            paths[prefix] = [`${target}/index.ts`];
        }
    }

    const currentTypes = compiler['types'] === undefined
        ? parsed.options.types ?? []
        : requireStringArray(compiler['types'], 'compilerOptions.types');
    tsConfig['compilerOptions'] = {
        ...compiler,
        paths,
        types: [...new Set([...currentTypes, LOCALIZE_PACKAGE])],
    };

    return jsonWrite(tsConfigPath, tsConfig);
}

/** Extracts a CSS directive path, including the @import url("...") form. */
function cssSpecifier(parameters: string): string | null {
    return parameters.match(/^(?:url\(\s*)?(['"])(.*?)\1/)?.[2] ?? null;
}

/**
 * Parse actual CSS directives so commented examples cannot count as installed themes. Load PostCSS
 * only during init and preserve the user's original text and comments.
 */
function configureStylesheet(config: IexUiConfig, projectPath: ProjectPath): AtomicWrite {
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

    return { targetPath: cssPath, contents: `${prefix}${currentCss}${suffix}` };
}

/**
 * Adds UI styles and localization to base options or explicit overrides. Angular replaces whole
 * arrays, so extend each override separately. Leave omitted fields inherited when configurations
 * combine. Preserve inject and bundleName on object entries.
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

        const styles: unknown[] = [...currentStyles];
        const inputs = new Set(currentStyles.map((entry: unknown) => {
            const input = typeof entry === 'string'
                ? entry
                : requireNonEmptyString(requireJsonObject(entry, 'Angular style')['input'], 'Angular style input');
            return resolve(workspaceRoot, input);
        }));
        const requiredStyles = [
            'node_modules/@angular/cdk/overlay-prebuilt.css',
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
 * Checks every declaration of an installed package in place. For new packages, validate the range
 * in the publisher's manifest.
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
    assertProjectCompatibility(packageJson, repository, true);
    const declared = readDeclaredDependencies(packageJson);

    for (const [name, section] of SETUP_DEPENDENCIES) {
        const required = requireNonEmptyString(peers[name] ?? dev[name], `registry dependency ${name}`);
        if (!isDependencyRange(required)) {
            throw new Error(`Invalid registry dependency range for ${name}.`);
        }
        const current = declared.get(name);
        if (current) {
            for (const version of current) {
                assertCompatibleDependency(name, version, required);
            }
        } else {
            const dependencies = requireJsonObject(packageJson[section] ?? {}, `package.json ${section}`);
            packageJson[section] = { ...dependencies, [name]: required };
        }
    }

    return jsonWrite(packagePath, packageJson);
}

/**
 * Plans initialization as a single transaction. Repeat runs preserve user settings. An empty
 * directory needs only the configuration and local schema until an app is added. For an existing
 * app, include all builds and their TypeScript configurations.
 * @param rootDir Checkout with registry sources and dependency versions.
 * @param cwd Workspace root that bounds all writes.
 * @param template Initial configuration for a new installation.
 * @param projectName Selected application in a multi-app workspace.
 * @returns Only changed files, ready to commit together.
 */
export function createProjectSetup(
    rootDir: string,
    cwd: string,
    template: unknown,
    projectName?: string,
): AtomicWrite[] {
    const projectPath: ProjectPath = (relativePath) => assertRealPathInsideDirectory(cwd, join(cwd, relativePath));
    const configPath = projectPath('iex-ui.config.json');
    const config = asIexUiConfig(existsSync(configPath) ? readJsonFile(configPath) : template);
    const writes = [
        jsonWrite(projectPath(CONFIG_SCHEMA_PATH), readJsonFile(join(rootDir, 'registry/schema/iex-ui-config.schema.json'))),
        jsonWrite(configPath, { ...config, $schema: `./${CONFIG_SCHEMA_PATH}` }),
    ];
    const angularPath = projectPath('angular.json');
    if (!existsSync(angularPath)) {
        return changedWrites(writes);
    }

    const application = selectApplication(projectPath, projectName);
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
        ...application.tsConfigPaths.map((path) => configureTypeScript(config, projectPath, path)),
        configureStylesheet(config, projectPath),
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
