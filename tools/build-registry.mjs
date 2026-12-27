// @ts-check

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoveryFor } from './catalog-metadata.mjs';
import { emitGeneratedFile } from './generation.mjs';
import { listSourceDirectories, listSourceFiles } from './source-files.mjs';
import { angularMetadata, isInternalComponent, objectProperty } from './component-api.mjs';
import { moduleSpecifier } from './source-import.mjs';
import ts from 'typescript';

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const uiRootDir = join(rootDir, 'packages/ui');
const componentsDir = join(uiRootDir, 'components');
const registryDir = join(rootDir, 'registry');
const registryItemsDir = join(registryDir, 'items');
const registryIndexPath = join(registryDir, 'index.json');
const registryCatalogPath = join(registryDir, 'registry.json');
const packageJsonPath = join(rootDir, 'package.json');
const utilsDir = join(uiRootDir, 'utils');
const coreDir = join(uiRootDir, 'core');
const integrationsDir = join(uiRootDir, 'integrations');
const overlayDir = join(coreDir, 'overlay');
const themeDir = join(coreDir, 'theme');
const viewportDir = join(coreDir, 'viewport');
const behaviorDir = join(coreDir, 'behavior');
const stylesDir = join(uiRootDir, 'styles');
// Keep the public @ui/utils barrel intact. Group only private files reached through explicit
// imports, so a simple control does not install virtual lists or Angular Forms helpers.
const utilityUnits = [
    {
        name: 'utils-native-forms',
        description: 'Native control names, checked state, disabled state and form reset.',
        modules: ['native-checked-state', 'native-disabled', 'native-form-name', 'native-reset'],
    },
    {
        name: 'utils-virtual-list',
        description: 'Windowing, keyboard navigation and logical order for virtual options.',
        modules: ['scroll-list-item', 'virtual-list', 'virtual-order'],
    },
    {
        name: 'control-symbols',
        description: 'Built-in indicators for installations without Lucide.',
        modules: ['control-symbols'],
    },
    {
        name: 'local-search',
        description: 'Search an immutable list of labels locally or in a dedicated worker.',
        modules: ['local-search', 'local-search.worker'],
    },
];

/**
 * Returns the owner of a utility for either an extensionless import or a registry source file.
 * Assigning each module once prevents overlapping install and update records.
 * @param {string} path Absolute utility path.
 * @returns {string} Registry identifier shared by the dependency graph and file list.
 */
function utilityOwner(path) {
    const module = basename(path, '.ts');
    return utilityUnits.find((unit) => unit.modules.includes(module))?.name ?? 'utils';
}

// The first module is the documented entry point. Preserve the original barrel as an
// aggregate so existing installations and direct imports keep the same file paths.
const coreUnits = [
    {
        name: 'overlay-motion',
        modules: ['overlay/animation'],
        description: 'Share the motion policy without installing overlay positioning.',
    },
    {
        name: 'behavior-errors',
        modules: ['behavior/errors'],
        description: 'Map errors to localized messages and recovery actions.',
    },
    {
        name: 'behavior-resources',
        modules: ['behavior/resource', 'behavior/async-options', 'behavior/read-pool'],
        description: 'Load data, share reads and discard stale responses.',
    },
    {
        name: 'behavior-profile',
        modules: ['behavior/profile', 'behavior/preferences'],
        description: 'Scope preferences and workspace state.',
    },
    {
        name: 'behavior-layout',
        modules: ['behavior/layout'],
        description: 'Select layout rules for the available space.',
    },
    {
        name: 'behavior-host',
        modules: ['behavior/host'],
        description: 'Integrate with the application host.',
    },
    {
        name: 'behavior-persistence',
        modules: ['behavior/persistence'],
        description: 'Configure storage and retention for drafts.',
    },
    {
        name: 'behavior-changes',
        modules: ['behavior/changes', 'behavior/leave-prompt'],
        description: 'Protect pending edits when a view closes.',
    },
    {
        name: 'behavior-actions',
        modules: ['behavior/shortcuts', 'behavior/actions'],
        description: 'Register commands and map their shortcuts.',
    },
    {
        name: 'behavior-shortcuts',
        modules: ['behavior/shortcuts.directive'],
        description: 'Handle scoped shortcuts in nested overlays.',
    },
    {
        name: 'behavior-listbox',
        modules: ['behavior/listbox'],
        description: 'Control list selection and keyboard navigation.',
    },
    {
        name: 'behavior-performance',
        modules: ['behavior/performance'],
        description: 'Configure rendering and loading policies.',
    },
];

/**
 * Resolves a core source file and extensionless imports to the same installation unit.
 * @param {string} path Absolute path inside a core layer.
 * @param {string} fallback Owning layer for modules without a dedicated item.
 * @returns {string} Registry item owning the source or the public barrel.
 */
function coreOwner(path, fallback) {
    const module = toPosix(relative(coreDir, path)).replace(/\.ts$/, '');
    return coreUnits.find((unit) => unit.modules.includes(module))?.name ?? fallback;
}

const inputPrimitiveFiles = [
    join(componentsDir, 'input/input.directive.ts'),
    join(componentsDir, 'input/input.types.ts'),
    join(componentsDir, 'input/input.variants.ts'),
    join(componentsDir, 'input/LICENSE.upstream.md'),
];

/**
 * @typedef {import('../registry/registry.types').UiRegistryCatalog} UiRegistryCatalog
 * @typedef {import('../registry/registry.types').UiRegistryCatalogFile} UiRegistryCatalogFile
 * @typedef {import('../registry/registry.types').UiRegistryCatalogItem} UiRegistryCatalogItem
 */

/**
 * @typedef {Readonly<Record<string, string>>} DependencyMap
 */

/**
 * @typedef PackageJson
 * @property {string} name
 * @property {string} version
 * @property {DependencyMap | undefined} peerDependencies
 */

/**
 * Normalizes separators so registry paths match across platforms.
 * @param {string} path File system path.
 * @returns {string}
 */
function toPosix(path) {
    return path.split('\\').join('/');
}

/**
 * Makes a path relative to the repository root.
 * @param {string} path Absolute path.
 * @returns {string}
 */
function rel(path) {
    return toPosix(relative(rootDir, path));
}

/**
 * Makes a path relative to the UI source package.
 * @param {string} path Absolute path.
 * @returns {string}
 */
function relFromUiRoot(path) {
    return toPosix(relative(uiRootDir, path));
}

/**
 * Checks whether a path falls inside a directory.
 * @param {string} directory Absolute directory path.
 * @param {string} path Path to check.
 * @returns {boolean}
 */
function isInsideDirectory(directory, path) {
    const relativePath = relative(directory, path);

    return relativePath === '' || (!relativePath.startsWith('..') && !isAbsolute(relativePath));
}

/**
 * Reads JSON with a basic runtime check.
 * @template T
 * @param {string} path Absolute path.
 * @returns {T}
 */
function readJson(path) {
    return /** @type {T} */ (JSON.parse(readFileSync(path, 'utf8')));
}

/**
 * Use the same source filter for file lists and dependency analysis. Otherwise an import used only
 * in a test could add components or npm packages even though the test never ships.
 * @param {string} path Source file path.
 * @returns {boolean} True for distributed files, including documentation and licenses.
 */
function isDistributableFile(path) {
    const normalizedPath = toPosix(path);
    const isTestSource = /\.(?:spec|test)\.[cm]?[jt]sx?$/.test(normalizedPath);
    const isTestDirectory = /(?:^|\/)(?:__tests__|__snapshots__)(?:\/|$)/.test(normalizedPath);

    return !isTestSource && !isTestDirectory;
}

/**
 * Classifies an installable file by its layer within packages/ui.
 * @param {string} target POSIX path relative to the installation root.
 * @returns {UiRegistryCatalogFile['type']} Public registry category.
 */
function classifyCatalogFile(target) {
    if (target.startsWith('components/')) {
        return 'registry:ui';
    }

    if (target.startsWith('core/') || target.startsWith('utils/')) {
        return 'registry:lib';
    }

    if (target.startsWith('styles/')) {
        return 'registry:style';
    }

    return 'registry:file';
}

/**
 * Extracts the npm package name from an import.
 * @param {string} specifier Module specifier from the import declaration.
 * @returns {string | null}
 */
function resolvePackageName(specifier) {
    if (specifier.startsWith('.') || specifier.startsWith('@ui/')) {
        return null;
    }

    const parts = specifier.split('/');

    if (specifier.startsWith('@')) {
        return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : null;
    }

    return parts[0] || null;
}

/**
 * Reads the named constants exported by the module that replaces Lucide in package-free installs.
 * Read the syntax tree without importing the module or running any component code.
 *
 * @returns {Set<string>} Public runtime bindings offered by the built-in indicators.
 */
function readControlSymbols() {
    const file = join(utilsDir, 'control-symbols.ts');
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
    const names = new Set();
    for (const statement of source.statements) {
        if (!ts.isVariableStatement(statement)) continue;
        if (!statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword))
            continue;
        for (const declaration of statement.declarationList.declarations) {
            if (ts.isIdentifier(declaration.name) && declaration.initializer)
                names.add(declaration.name.text);
        }
    }
    return names;
}

const controlSymbols = readControlSymbols();

/**
 * Installation rewrites a named Lucide import to the local indicator module. Reject unsupported
 * imports during publication so the first consumer without Lucide can compile the same catalog.
 *
 * @param {ts.Node} node Module reference in a distributed source file.
 * @param {string} specifier Original module path before rewriting.
 * @param {string} file Source file to show in a generator diagnostic.
 */
function validateControlImport(node, specifier, file) {
    const clause = ts.isImportDeclaration(node) ? node.importClause : undefined;
    const bindings = clause?.namedBindings;
    if (
        specifier !== '@lucide/icons' ||
        clause?.name ||
        !bindings ||
        !ts.isNamedImports(bindings)
    ) {
        throw new Error('Use named imports from @lucide/icons in ' + rel(file));
    }
    for (const entry of bindings.elements) {
        const name = (entry.propertyName ?? entry.name).text;
        if (!controlSymbols.has(name)) {
            throw new Error('Missing control symbol ' + name + ' for ' + rel(file));
        }
    }
}

/**
 * Inspect only real module references. Examples in comments add no dependencies. Type imports,
 * dynamic imports, re-exports, and import assignments must resolve alongside regular imports.
 * @param {string} file TypeScript file included in the distribution.
 * @returns {{ modules: string[], selectors: string[], localize: boolean, animationStyles: boolean }}
 */
function readSourceMetadata(file) {
    const source = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
    );
    const modules = new Set();
    /** @type {string[]} */
    const selectors = [];
    let localize = false;
    let animationStyles = false;
    /**
     * Collects the dependencies and public selectors of an installable file. Validate
     * icon imports before adding them to the registry so every provider remains optional.
     * @param {ts.Node} node Node in the original syntax tree.
     */
    const visit = (node) => {
        const specifier = moduleSpecifier(node);
        if (specifier !== undefined) {
            if (resolvePackageName(specifier) === '@lucide/icons') {
                validateControlImport(node, specifier, file);
            }
            modules.add(specifier);
        }
        if (ts.isClassDeclaration(node) && !isInternalComponent(node)) {
            const metadata = angularMetadata(node);
            const selector = metadata && objectProperty(metadata, 'selector');
            if (selector && ts.isStringLiteralLike(selector)) {
                // A comma inside an attribute value is part of a single CSS selector.
                const parts = selector.text.match(/(?:\[[^\]]*\]|[^,])+/g) ?? [];
                selectors.push(...parts.map((part) => part.trim()).filter(Boolean));
            }
        }
        if (
            ts.isTaggedTemplateExpression(node) &&
            ts.isIdentifier(node.tag) &&
            node.tag.text === '$localize'
        ) {
            localize = true;
        }
        // Classes can appear in Angular templates or cn() arguments. A comment about an animation
        // must never add files to an installation.
        if (
            (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) &&
            node.getText(source).includes('ui-animate-')
        ) {
            animationStyles = true;
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
    return { modules: [...modules], selectors, localize, animationStyles };
}

/** @type {Map<string, ReturnType<typeof readSourceMetadata>>} */
const sourceMetadataCache = new Map();

/**
 * Caches parsed metadata for selector discovery and both dependency graphs.
 * @param {string} file Source file path.
 * @returns {ReturnType<typeof readSourceMetadata>} Metadata scoped to this generator run.
 */
function sourceMetadata(file) {
    const cached = sourceMetadataCache.get(file);
    if (cached) return cached;
    const parsed = readSourceMetadata(file);
    sourceMetadataCache.set(file, parsed);
    return parsed;
}

/**
 * Collects peer dependencies used by distributed code. Check $localize tagged templates separately
 * because the global has no module import.
 * @param {string[]} files Component files.
 * @param {DependencyMap} peerDependencies All declared peer dependencies.
 * @returns {string[]}
 */
function collectPeerDependencies(files, peerDependencies) {
    const used = new Set();
    for (const file of files.filter((path) => path.endsWith('.ts') && isDistributableFile(path))) {
        const source = sourceMetadata(file);
        if (source.localize && Object.hasOwn(peerDependencies, '@angular/localize')) {
            used.add('@angular/localize');
        }
        for (const specifier of source.modules) {
            const packageName = resolvePackageName(specifier);
            if (packageName && Object.hasOwn(peerDependencies, packageName)) {
                used.add(packageName);
            }
        }
    }
    return [...used].sort();
}

/**
 * Resolves an `@ui` import to an absolute source path.
 * @param {string} specifier Module specifier.
 * @returns {string | null}
 */
function resolveUiAliasImport(specifier) {
    if (specifier.startsWith('@ui/integrations/')) {
        return join(integrationsDir, specifier.slice('@ui/integrations/'.length));
    }

    if (specifier === '@ui/utils' || specifier.startsWith('@ui/utils/')) {
        return join(utilsDir, specifier.replace(/^@ui\/utils\/?/, ''));
    }

    if (specifier === '@ui/core' || specifier.startsWith('@ui/core/')) {
        return join(coreDir, specifier.replace(/^@ui\/core\/?/, ''));
    }

    if (specifier === '@ui/styles' || specifier.startsWith('@ui/styles/')) {
        return join(stylesDir, specifier.replace(/^@ui\/styles\/?/, ''));
    }

    if (specifier === '@ui/components' || specifier.startsWith('@ui/components/')) {
        return join(componentsDir, specifier.replace(/^@ui\/components\/?/, ''));
    }

    return null;
}

/**
 * Checks whether the resolved component import needs only the input primitive.
 * @param {string} resolvedPath Absolute import path.
 * @returns {boolean}
 */
function isInputPrimitivePath(resolvedPath) {
    return inputPrimitiveFiles.some((file) => {
        const withoutExtension = file.replace(/\.ts$/, '');

        return resolvedPath === file || resolvedPath === withoutExtension;
    });
}

/**
 * Maps a packages/ui import to its registry item. Optional providers have dedicated entries and
 * stay out of base.
 * @param {string} currentComponentName Component or standalone layer being installed.
 * @param {string} resolvedPath Absolute import path.
 * @returns {string | null} Dependency name or null for a local or external import.
 * @throws If the import does not identify an installable core layer.
 */
function resolveRegistryDependencyName(currentComponentName, resolvedPath) {
    const integration = integrationOwner(resolvedPath);
    if (integration) {
        const integrationName = integration.name;
        if (
            ['theme', 'overlay', 'viewport', 'behavior', 'utils', 'styles'].includes(
                currentComponentName,
            ) ||
            coreUnits.some((unit) => unit.name === currentComponentName) ||
            utilityUnits.some((unit) => unit.name === currentComponentName)
        ) {
            throw new Error(
                `Base layer ${currentComponentName} must not depend on optional integration ${integrationName}.`,
            );
        }
        return currentComponentName === integrationName ? null : integrationName;
    }

    if (isInsideDirectory(utilsDir, resolvedPath)) {
        return utilityOwner(resolvedPath);
    }

    if (isInsideDirectory(stylesDir, resolvedPath)) {
        return 'styles';
    }

    if (isInsideDirectory(overlayDir, resolvedPath)) {
        return coreOwner(resolvedPath, 'overlay');
    }

    if (isInsideDirectory(themeDir, resolvedPath)) {
        return 'theme';
    }

    if (isInsideDirectory(viewportDir, resolvedPath)) {
        return 'viewport';
    }

    if (isInsideDirectory(behaviorDir, resolvedPath)) {
        return coreOwner(resolvedPath, 'behavior');
    }

    if (isInsideDirectory(coreDir, resolvedPath)) {
        throw new Error('Import a specific core layer instead of the core barrel: ' + resolvedPath);
    }

    if (!isInsideDirectory(componentsDir, resolvedPath)) {
        return null;
    }

    const componentRelativePath = toPosix(relative(componentsDir, resolvedPath));
    const [componentName] = componentRelativePath.split('/');

    if (!componentName || componentName === currentComponentName) {
        return null;
    }

    if (componentName === 'input' && isInputPrimitivePath(resolvedPath)) {
        return 'input-primitive';
    }

    return componentName;
}

/**
 * Collects dependencies within the UI registry. Providers, utils, theme, viewport, and styles
 * install separately. Both aliases and relative imports can refer to other components.
 * @param {string} currentComponentName Component or standalone layer being installed.
 * @param {string[]} files Files in the current registry item.
 * @returns {string[]}
 */
function collectRegistryDependencies(currentComponentName, files) {
    const dependencies = new Set();
    for (const file of files.filter((path) => path.endsWith('.ts') && isDistributableFile(path))) {
        const source = sourceMetadata(file);

        if (source.animationStyles) {
            dependencies.add('styles');
        }

        for (const specifier of source.modules) {
            const resolvedPath = specifier.startsWith('.')
                ? resolve(dirname(file), specifier)
                : resolveUiAliasImport(specifier);
            if (!resolvedPath) continue;

            const dependencyName = resolveRegistryDependencyName(
                currentComponentName,
                resolvedPath,
            );
            if (dependencyName) {
                dependencies.add(dependencyName);
            }
        }
    }

    dependencies.delete(currentComponentName);
    return [...dependencies].sort();
}

/**
 * Converts a component name to a display title.
 * @param {string} name Component name.
 * @returns {string}
 */
function buildTitle(name) {
    return name
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

/**
 * Converts a component's files to portable catalog entries.
 * @param {string[]} files Source files for the item.
 * @returns {UiRegistryCatalogFile[]}
 */
function buildCatalogFiles(files) {
    return files.filter(isDistributableFile).map((path) => {
        const target = relFromUiRoot(path);
        return { path: rel(path), type: classifyCatalogFile(target), target };
    });
}

const packageJson = readJson(packageJsonPath);
const peerDependencies = packageJson.peerDependencies ?? {};
const componentDirs = listSourceDirectories(componentsDir);

// A focused editor owns both its direct and lazy entry points. Other integrations
// continue to install their entire directory, including nested adapter modules.
const integrationUnits = (
    existsSync(integrationsDir) ? listSourceDirectories(integrationsDir) : []
).flatMap((directory) => {
    const name = basename(directory);
    const root = { name, directory };
    if (name !== 'form-editors') return [root];
    return [
        ...listSourceDirectories(directory).map((child) => ({
            name: 'form-' + basename(child) + '-editor',
            directory: child,
        })),
        root,
    ];
});

/**
 * Finds the most specific integration for an import or file. Child entries precede
 * their parent so a shared path cannot acquire two owners in the consumer lockfile.
 * @param {string} path Absolute source path.
 * @returns {{name:string, directory:string} | undefined} Matching installation unit.
 */
function integrationOwner(path) {
    return integrationUnits.find((unit) => isInsideDirectory(unit.directory, path));
}

const behaviorFiles = listSourceFiles(behaviorDir);
const overlayFiles = listSourceFiles(overlayDir);
const baseLayerFiles = {
    styles: listSourceFiles(stylesDir),
    utils: listSourceFiles(utilsDir).filter((file) => utilityOwner(file) === 'utils'),
    overlay: overlayFiles.filter((file) => coreOwner(file, 'overlay') === 'overlay'),
    theme: listSourceFiles(themeDir),
    viewport: listSourceFiles(viewportDir),
    behavior: behaviorFiles.filter((file) => coreOwner(file, 'behavior') === 'behavior'),
};

/**
 * @param {string} name Registry item name.
 * @param {UiRegistryCatalogItem['type']} type Item category.
 * @param {string} title Display title.
 * @param {string} description Purpose of the item.
 * @param {string[]} files Source files.
 * @param {string[]} registryDependencies Other required registry items.
 * @param {Record<string, unknown>} meta Additional metadata.
 * @returns {UiRegistryCatalogItem}
 */
function createCatalogItem(name, type, title, description, files, registryDependencies, meta) {
    return {
        name,
        type,
        title,
        description,
        files: buildCatalogFiles(files),
        dependencies: collectPeerDependencies(files, peerDependencies),
        registryDependencies,
        meta,
    };
}

/** @type {UiRegistryCatalogItem[]} */
const baseLayerCatalogItems = [
    createCatalogItem(
        'styles',
        'registry:style',
        'Styles',
        'Shared iEX UI styles and SCSS utilities that work without the Angular runtime.',
        baseLayerFiles.styles,
        collectRegistryDependencies('styles', baseLayerFiles.styles),
        {
            rootAlias: '@ui/styles',
            layer: 'styles',
        },
    ),
    createCatalogItem(
        'utils',
        'registry:lib',
        'Utils',
        'Utilities for merging classes and checking DOM availability.',
        baseLayerFiles.utils,
        collectRegistryDependencies('utils', baseLayerFiles.utils),
        {
            rootAlias: '@ui/utils',
            layer: 'utils',
        },
    ),
    createCatalogItem(
        'overlay',
        'registry:lib',
        'Overlay',
        'Shared positioning and scroll locking for overlays.',
        baseLayerFiles.overlay,
        collectRegistryDependencies('overlay', baseLayerFiles.overlay),
        {
            rootAlias: '@ui/core/overlay',
            layer: 'core',
        },
    ),
    ...coreUnits.flatMap(({ name, description, modules }) => {
        const files = [...overlayFiles, ...behaviorFiles].filter(
            (file) => coreOwner(file, '') === name,
        );
        if (files.length === 0) return [];
        return [
            createCatalogItem(
                name,
                'registry:lib',
                buildTitle(name),
                description,
                files,
                collectRegistryDependencies(name, files),
                { rootAlias: '@ui/core/' + modules[0], layer: 'core' },
            ),
        ];
    }),
    createCatalogItem(
        'behavior',
        'registry:lib',
        'Behavior',
        'Headless selection, asynchronous options, commands and scoped preferences.',
        baseLayerFiles.behavior,
        collectRegistryDependencies('behavior', baseLayerFiles.behavior),
        {
            rootAlias: '@ui/core/behavior',
            layer: 'core',
        },
    ),
    createCatalogItem(
        'theme',
        'registry:lib',
        'Theme',
        'Theme settings, tokens, and providers for iEX UI.',
        baseLayerFiles.theme,
        collectRegistryDependencies('theme', baseLayerFiles.theme),
        {
            rootAlias: '@ui/core/theme',
            layer: 'core',
        },
    ),
    createCatalogItem(
        'viewport',
        'registry:lib',
        'Viewport',
        'Track viewport dimensions and breakpoints with Angular CDK Layout.',
        baseLayerFiles.viewport,
        collectRegistryDependencies('viewport', baseLayerFiles.viewport),
        {
            rootAlias: '@ui/core/viewport',
            layer: 'core',
        },
    ),
];

/**
 * Build optional integrations from their own sources. Use production imports to determine peer
 * packages and registry dependencies. Exclude test dependencies.
 */
const integrationCatalogItems = integrationUnits.map((unit) => {
    const { name, directory } = unit;
    const files = listSourceFiles(directory).filter((file) => integrationOwner(file) === unit);
    return createCatalogItem(
        name,
        'registry:lib',
        buildTitle(name),
        `Optional ${name} integration for iEX UI.`,
        files,
        collectRegistryDependencies(name, files),
        {
            rootAlias: `@ui/integrations/${toPosix(relative(integrationsDir, directory))}`,
            layer: 'integration',
            framework: 'angular',
        },
    );
});

/** @type {UiRegistryCatalogItem} */
const inputPrimitiveCatalogItem = createCatalogItem(
    'input-primitive',
    'registry:lib',
    'Input Primitive',
    'Install the input directives without the full text input component.',
    inputPrimitiveFiles,
    collectRegistryDependencies('input', inputPrimitiveFiles),
    {
        entrypoint: '@ui/components/input/input.directive',
        selectors: inputPrimitiveFiles
            .filter((path) => path.endsWith('.ts'))
            .flatMap((path) => sourceMetadata(path).selectors)
            .sort(),
        framework: 'angular',
        layer: 'primitive',
    },
);

/** @type {UiRegistryCatalogItem[]} */
const catalogItems = [
    ...baseLayerCatalogItems,
    ...utilityUnits.map(({ name, description, modules }) => {
        const files = modules.map((module) => join(utilsDir, module + '.ts'));
        return createCatalogItem(
            name,
            'registry:lib',
            buildTitle(name),
            description,
            files,
            collectRegistryDependencies(name, files),
            {
                layer: 'utils',
                ...(name === 'local-search' ? { entrypoint: '@ui/utils/local-search' } : {}),
            },
        );
    }),
    ...integrationCatalogItems,
    inputPrimitiveCatalogItem,
];

for (const componentDir of componentDirs) {
    const name = basename(componentDir);
    const files = listSourceFiles(componentDir);
    // A module can declare multiple directives. Use Angular decorators and class visibility to
    // identify the public API independently of file names.
    const selectors = files
        .filter((path) => isDistributableFile(path) && path.endsWith('.ts'))
        .flatMap((path) => sourceMetadata(path).selectors)
        .sort();

    const dependencies = collectPeerDependencies(files, peerDependencies);
    const { description, aliases, alternatives } = discoveryFor(name);

    catalogItems.push({
        name,
        type: 'registry:ui',
        title: buildTitle(name),
        description,
        files: buildCatalogFiles(files),
        dependencies,
        registryDependencies: collectRegistryDependencies(name, files),
        meta: {
            entrypoint: `@ui/components/${name}`,
            selectors,
            aliases,
            alternatives,
            framework: 'angular',
        },
    });
}

/** @type {Map<string, number>} Source size before the CLI rewrites imports. */
const fileSizes = new Map();

/** Hash source contents to distinguish revisions within a single package version. */
const versionedCatalogItems = catalogItems.map((item) => {
    const digest = createHash('sha256');
    for (const [index, file] of item.files.entries()) {
        if (index > 0) {
            digest.update('\0');
        }
        const contents = readFileSync(join(rootDir, file.path));
        fileSizes.set(file.path, contents.byteLength);
        digest.update(file.path).update('\0').update(contents);
    }

    return { ...item, meta: { ...item.meta, contentHash: digest.digest('hex') } };
});

/** @type {UiRegistryCatalog} */
const registryCatalog = {
    $schema: './schema/iex-registry.schema.json',
    name: packageJson.name,
    homepage: 'https://github.com/iexexchanger/ui',
    version: packageJson.version,
    framework: 'angular',
    items: versionedCatalogItems,
};

/**
 * Check the file system directly without writing. A Git diff alone would miss untracked or
 * unexpected files.
 */
/** @type {Map<string, string>} */
const outputs = new Map([
    [registryIndexPath, `${JSON.stringify(versionedCatalogItems, null, 2)}\n`],
    [registryCatalogPath, `${JSON.stringify(registryCatalog, null, 2)}\n`],
]);
for (const item of versionedCatalogItems) {
    outputs.set(join(registryItemsDir, `${item.name}.json`), `${JSON.stringify(item, null, 2)}\n`);
}

/**
 * Builds the family page summary without shipping the registry or unrelated sources to the
 * browser. Count distinct paths because shared layers can overlap with full components.
 * @param {UiRegistryCatalogItem} root Public gallery item.
 */
function installationSummary(root) {
    const pending = [root.name];
    const resolved = new Set();
    const files = new Set();
    const packages = new Set();
    let bytes = 0;
    for (const name of pending) {
        if (resolved.has(name)) continue;
        const item = itemsByName.get(name);
        if (!item) throw new Error('Unknown registry dependency ' + name);
        resolved.add(name);
        pending.push(...item.registryDependencies);
        for (const dependency of item.dependencies) packages.add(dependency);
        for (const file of item.files) {
            if (files.has(file.path)) continue;
            files.add(file.path);
            bytes += fileSizes.get(file.path) ?? 0;
        }
    }
    resolved.delete(root.name);
    return {
        files: files.size,
        bytes,
        packages: [...packages].sort(),
        direct: root.registryDependencies,
        transitive: [...resolved]
            .filter((name) => !root.registryDependencies.includes(name))
            .sort(),
    };
}

const itemsByName = new Map(versionedCatalogItems.map((item) => [item.name, item]));
const demo = join(rootDir, 'apps/app/src/app');
if (existsSync(demo)) {
    // Block templates live outside the installable registry. Pin their bytes separately so
    // Create can reproduce the selected sources even when the package version stays the same.
    const blockDirectory = join(rootDir, 'templates/blocks');
    /** @type {Record<string, string>} */
    const blockHashes = {};
    if (existsSync(blockDirectory)) {
        for (const filename of readdirSync(blockDirectory).sort()) {
            if (!/^[a-z][a-z0-9-]*\.component\.ts$/.test(filename)) continue;
            const block = basename(filename, '.component.ts');
            blockHashes[block] = createHash('sha256')
                .update(readFileSync(join(blockDirectory, filename)))
                .digest('hex');
        }
    }
    const identity = {
        name: registryCatalog.name,
        version: registryCatalog.version,
        revision: createHash('sha256').update(JSON.stringify(registryCatalog)).digest('hex'),
    };
    outputs.set(
        join(demo, 'recipe-catalog.generated.ts'),
        [
            '// Generated by pnpm run registry:build.',
            `export const RECIPE_CATALOG = ${JSON.stringify(identity, null, 2)} as const;`,
            `export const BLOCK_HASHES: Readonly<Record<string, string>> = ${JSON.stringify(blockHashes, null, 2)};`,
            '',
        ].join('\n'),
    );
    const summaries = Object.fromEntries(
        versionedCatalogItems
            .filter((item) => item.type === 'registry:ui')
            .map((item) => [item.name, installationSummary(item)]),
    );
    outputs.set(
        join(demo, 'installation.generated.ts'),
        [
            '// Generated by pnpm run registry:build.',
            "import type { InstallationSummary } from './demo/installation-summary';",
            `export const INSTALLATION: Readonly<Record<string, InstallationSummary>> = ${JSON.stringify(summaries, null, 2)};`,
            '',
        ].join('\n'),
    );
}

// Detect extra files before writing anything so a change in the distributed file list cannot leave
// a partial catalog.
if (existsSync(registryItemsDir)) {
    for (const name of readdirSync(registryItemsDir)) {
        if (!outputs.has(join(registryItemsDir, name))) {
            throw new Error(
                `Unexpected registry item ${name}. Review it before removing the file.`,
            );
        }
    }
}

const checkOnly = process.argv.includes('--check');
for (const [path, contents] of outputs) {
    emitGeneratedFile(path, contents, checkOnly, 'pnpm run registry:build');
}
process.stdout.write(
    `${checkOnly ? 'Verified' : 'Built'} the registry with ${componentDirs.length} components and ${catalogItems.length} items.\n`,
);
