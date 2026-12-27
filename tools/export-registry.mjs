// @ts-check
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import ts from 'typescript';
import {
    assertRealPathInsideDirectory,
    readJsonFile,
    relativePosix,
    resolveProjectedRealPath,
} from '../packages/cli/dist/fs.js';
import { requireJsonObject, requireStringRecord } from '../packages/cli/dist/json.js';
import { listBlocks } from '../packages/cli/dist/blocks.js';
import { assertAcyclicRegistry } from '../packages/cli/dist/registry-graph.js';
import {
    REGISTRY_NAMESPACE,
    loadRegistry,
    registryContentHash,
    resolveRegistryItems,
    resolveRegistrySourcePath,
} from '../packages/cli/dist/registry.js';
import { rewriteInstalledImports } from '../packages/cli/dist/imports.js';
import { angularMetadata, objectProperty } from './component-api.mjs';
import { emitGeneratedFile } from './generation.mjs';
import { moduleSpecifier } from './source-import.mjs';

/**
 * @typedef {import('../packages/cli/dist/core.js').IexUiRegistryItem} RegistryItem
 * @typedef {import('../packages/cli/dist/registry.js').InstallOperation} Operation
 * @typedef {Omit<RegistryItem, 'type'> & {type: RegistryItem['type'] | 'registry:block'}} ExportItem
 * @typedef {{item: ExportItem, operations: Operation[]}} Entry
 */

/**
 * Prepares import rewrites with the CLI's installation logic. Keep all operations in memory
 * without writing to targetPath.
 * @param {string} name Name of the source owner.
 * @param {string} sourcePath Validated absolute source path.
 * @param {string} targetPath Relative path in the Angular app.
 * @returns {Operation}
 */
function operation(name, sourcePath, targetPath) {
    return {
        itemName: name,
        sourcePath,
        targetPath,
        writePath: targetPath,
        contents: readFileSync(sourcePath),
        exists: false,
        mode: 0o644,
    };
}

/**
 * Verify the source revision before rewriting imports. Never publish local edits with stale
 * dependency metadata or checksums.
 * @param {string} root Library root.
 * @param {RegistryItem} item Local registry entry.
 * @returns {Entry}
 */
function libraryEntry(root, item) {
    const operations = item.files.map((file) => {
        const source = resolveRegistrySourcePath(root, file);
        assertRealPathInsideDirectory(join(root, 'packages/ui'), source);
        return operation(item.name, source, 'src/ui/' + file.target);
    });
    const expected = item.meta?.['contentHash'];
    const files = item.files.map(({ path }, index) => ({ path, content: operations[index].contents }));
    if (expected !== undefined && registryContentHash(files) !== expected) {
        throw new Error(
            'Source files changed for ' + item.name + '. Run pnpm run registry:build.',
        );
    }
    return { item, operations };
}

/**
 * Reads external templates and styles from the decorator without running the component. Fail on
 * dynamic references to avoid shipping an incomplete example.
 * @param {ts.ClassDeclaration} declaration Example declaration or one of its dependencies.
 * @returns {string[]} Paths relative to the component file.
 */
function componentAssets(declaration) {
    const metadata = angularMetadata(declaration);
    if (!metadata) return [];
    const assets = [];
    for (const name of ['templateUrl', 'styleUrl', 'styleUrls']) {
        const value = objectProperty(metadata, name);
        if (!value) continue;
        const elements = ts.isArrayLiteralExpression(value) ? value.elements : [value];
        for (const element of elements) {
            if (!ts.isStringLiteralLike(element)) {
                throw new Error(
                    'Could not resolve ' + name + ' in ' + declaration.getSourceFile().fileName,
                );
            }
            assets.push(element.text);
        }
    }
    return assets;
}

/**
 * Embed portraits from static src attributes in exported examples. A separate app has no access to
 * the gallery's public directory, and registry files carry text. The gallery itself still loads
 * the images separately.
 * @param {string} root Library root containing the public images.
 * @param {Operation} source Read operation for a template or source module.
 * @returns {Operation} Original module or a template copy with self-contained URLs.
 */
function embedDemoPortraits(root, source) {
    if (!source.sourcePath.endsWith('.html')) return source;
    const html = Buffer.from(source.contents).toString('utf8');
    const directory = join(root, 'apps/app/public');
    const result = html.replace(
        /\bsrc="(demo-data\/avatars\/[a-z0-9_-]+\.jpg)"/g,
        (_attribute, path) => {
            const file = assertRealPathInsideDirectory(directory, join(directory, path));
            const data = readFileSync(file).toString('base64');
            return 'src="data:image/jpeg;base64,' + data + '"';
        },
    );
    return result === html ? source : { ...source, contents: Buffer.from(result) };
}

/**
 * Builds a runnable example with its supporting components. Prefer a short preview and fall back
 * to the full card.
 * @param {string} root Checkout root.
 * @param {RegistryItem} family Family from the validated catalog.
 * @returns {Entry}
 */
function demoEntry(root, family) {
    const app = join(root, 'apps/app/src/app');
    const name = family.name + '-demo';
    const preview = join(app, 'demo/previews', family.name + '-preview.component.ts');
    const detailed = join(app, 'demo/examples', family.name + '-examples.component.ts');
    const items = new Set([family.name]);
    const packages = new Set();
    /** @type {Map<string, Operation>} */
    const files = new Map();

    /**
     * Visit local imports once per file. Resolve npm package names separately from secondary
     * Angular entry points and keep library imports as registry dependencies.
     * @param {string} path Absolute path inside the gallery.
     */
    function visit(path) {
        const file = assertRealPathInsideDirectory(app, path);
        if (files.has(file)) return;
        const source = operation(name, file, 'src/ui/examples/' + relativePosix(app, file));
        files.set(file, embedDemoPortraits(root, source));
        if (!file.endsWith('.ts')) return;
        const parsed = ts.createSourceFile(
            file,
            Buffer.from(source.contents).toString('utf8'),
            ts.ScriptTarget.Latest,
            true,
        );

        /**
         * Read only module references and Angular resources.
         * @param {ts.Node} node Current syntax node.
         */
        function scan(node) {
            const specifier = moduleSpecifier(node);
            if (specifier?.startsWith('.')) {
                const base = resolve(dirname(file), specifier);
                visit(existsSync(base + '.ts') ? base + '.ts' : join(base, 'index.ts'));
            } else if (specifier?.startsWith('@ui/')) {
                const [, layer, entry] = specifier.split('/');
                items.add(layer === 'utils' ? layer : entry);
            } else if (specifier) {
                const segments = specifier.startsWith('@') ? 2 : 1;
                packages.add(specifier.split('/').slice(0, segments).join('/'));
            }
            if (ts.isClassDeclaration(node)) {
                for (const asset of componentAssets(node)) {
                    visit(resolve(dirname(file), asset));
                }
            }
            ts.forEachChild(node, scan);
        }
        scan(parsed);
    }

    visit(existsSync(preview) ? preview : detailed);
    return {
        item: {
            name,
            title: family.title + ' Demo',
            type: 'registry:component',
            description: 'Runnable Angular example for ' + family.title + '.',
            dependencies: [...packages].sort(),
            registryDependencies: [...items].sort(),
            files: [],
        },
        operations: [...files.values()],
    };
}

/**
 * Exports CLI blocks as independent items alongside the components. Older checkouts without
 * templates/blocks export only UI items.
 * @param {string} root Checkout to inspect.
 * @returns {Entry[]} Files and minimum dependencies for each block.
 */
function blockEntries(root) {
    const directory = join(root, 'templates/blocks');
    if (!existsSync(directory)) return [];
    return listBlocks().map((block) => {
        const file = assertRealPathInsideDirectory(directory, join(root, block.source));
        const target = 'src/ui/components/blocks/' + block.name + '.component.ts';
        return {
            item: {
                name: block.name,
                title: block.title,
                type: 'registry:block',
                description: block.description,
                registryDependencies: block.items,
                dependencies: ['@angular/core', '@angular/localize'],
                meta: { selectors: [block.selector] },
                files: [],
            },
            operations: [operation(block.name, file, target)],
        };
    });
}

/**
 * Builds a compact index and one manifest per item. Each checksum covers the files clients
 * receive after import rewrites. Keep the original source checksum for revision comparisons.
 * @param {string} rootDir Checkout with a built registry.
 * @param {string} outputDir Separate publication directory.
 * @param {boolean} [checkOnly] Check the file list and JSON contents without writing.
 * @param {string} [releaseVersion] Version from the staged CLI archive. A regular checkout
 * export keeps the version from the source catalog.
 * @returns {number} Number of published items including examples.
 */
export function exportRegistry(rootDir, outputDir, checkOnly = false, releaseVersion) {
    const root = realpathSync(rootDir);
    const output = resolveProjectedRealPath(outputDir);
    if (output === root || output === resolveProjectedRealPath(join(root, 'registry'))) {
        throw new Error('Export requires a separate directory.');
    }
    const loaded = loadRegistry(root);
    assertAcyclicRegistry(loaded.registry.items);
    const manifest = requireJsonObject(readJsonFile(join(root, 'package.json')), 'package.json');
    const peers = requireStringRecord(manifest['peerDependencies'], 'peerDependencies');
    const library = new Map(
        loaded.registry.items.map((item) => [item.name, libraryEntry(root, item)]),
    );
    const entries = [...library.values()];
    for (const family of loaded.registry.items) {
        if (!/^[a-z][a-z0-9-]*$/.test(family.name) || family.name === 'registry') {
            throw new Error('Unsupported item name: ' + family.name);
        }
        if (family.type === 'registry:ui') {
            if (library.has(family.name + '-demo'))
                throw new Error('Example name already in use: ' + family.name);
            entries.push(demoEntry(root, family));
        }
    }

    entries.push(...blockEntries(root));
    /** @type {Map<string, string>} */
    const results = new Map();
    /** @type {import('../packages/cli/dist/imports.js').ModuleReferenceCache} */
    const references = new Map();
    const items = entries.map(({ item, operations }) => {
        const path = 'r/' + item.name + '.json';
        if (results.has(path)) throw new Error('Duplicate item name: ' + item.name);
        const dependencies = item.dependencies.map((dependency) => {
            const version = peers[dependency];
            if (!version)
                throw new Error('Missing version for package ' + dependency + ' required by ' + item.name);
            return dependency + '@' + version;
        });
        const closure = resolveRegistryItems(loaded, item.registryDependencies);
        const shared = closure.flatMap((entry) => library.get(entry.name)?.operations ?? []);
        const targets = new Map(shared.map((file) => [file.sourcePath, file.targetPath]));
        const installed = rewriteInstalledImports(operations, root, references, targets);
        const files = installed.map((file) => ({
            path: relativePosix(root, file.sourcePath),
            target: file.targetPath,
            type: 'registry:file',
            content: Buffer.from(file.contents).toString('utf8'),
        }));
        const entry = {
            name: item.name,
            title: item.title,
            type: item.type,
            description: item.description,
            dependencies,
            registryDependencies: item.registryDependencies.map((key) => REGISTRY_NAMESPACE + '/' + key),
            meta: {
                ...item.meta,
                framework: 'angular',
                sourceVersion: releaseVersion ?? loaded.registry.version,
                sourceContentHash: item.meta?.['contentHash'],
                contentHash: registryContentHash(files),
            },
        };
        results.set(path, JSON.stringify({ ...entry, files }, null, 2) + '\n');
        return { ...entry, files: files.map(({ path, target, type }) => ({ path, target, type })) };
    });
    const index =
        JSON.stringify(
            { name: REGISTRY_NAMESPACE.slice(1), homepage: loaded.registry.homepage, items },
            null,
            2,
        ) + '\n';
    results.set('r/registry.json', index);
    results.set('registry.json', index);
    for (const [path, contents] of results) {
        const target = assertRealPathInsideDirectory(output, join(output, path));
        emitGeneratedFile(target, contents, checkOnly, 'pnpm run registry:export');
    }
    if (checkOnly) {
        // Removing an item from the index leaves its old URL accessible. Leave hosting files and
        // the directory itself untouched.
        for (const file of readdirSync(join(output, 'r'), { withFileTypes: true })) {
            if (file.isDirectory() || !file.name.endsWith('.json')) continue;
            const path = 'r/' + file.name;
            if (!results.has(path)) {
                throw new Error(
                    'Unexpected item in the export: ' + path + '. Rebuild the registry in a fresh directory.',
                );
            }
        }
    }
    return items.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const { values } = parseArgs({
        options: {
            root: { type: 'string', default: process.cwd() },
            output: { type: 'string' },
            check: { type: 'boolean', default: false },
        },
    });
    const target = values.output ?? join(values.root, 'dist/registry-export');
    const count = exportRegistry(values.root, target, values.check);
    process.stdout.write('Exported iEX UI items: ' + count + ' (' + target + ')\n');
}
