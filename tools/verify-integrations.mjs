// @ts-check
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { moduleSpecifier } from './source-import.mjs';

/**
 * Module reference from the syntax tree, including type-only dependencies.
 * @typedef {{specifier: string, line: number}} SourceReference
 */

/**
 * Dependency of an emitted file as recorded in the esbuild metafile, independent of chunk naming.
 * @typedef {{path: string, kind: string, external: boolean}} OutputImport
 */

/**
 * Validated output metadata. Count SDK inputs only when they contribute emitted bytes.
 * @typedef {{entryPoint: string | null, imports: OutputImport[], sdkInputs: string[], javascript: boolean}} BuildOutput
 */

const ignoredDirectories = new Set(['__tests__', 'tests', 'specs', 'docs', 'node_modules']);

/**
 * Narrows unknown JSON to a record, excluding arrays and null.
 * @param {unknown} value External value.
 * @returns {value is Record<string, unknown>} Whether named fields can be read.
 */
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Compare path segments so a sibling such as ui-sdk-other cannot match a shared prefix.
 * @param {string} file Absolute file or directory path.
 * @param {string} directory Absolute root of the allowed subtree.
 * @returns {boolean} Whether the path equals the root or falls inside it.
 */
function isWithin(file, directory) {
    const relative = path.relative(directory, file);
    return (
        relative === '' ||
        (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
    );
}

/**
 * Collects TypeScript sources that ship with the library, excluding tests and docs.
 * @param {string} directory Current source directory.
 * @returns {Promise<string[]>} Absolute paths to regular .ts and .tsx files.
 */
async function collectSources(directory) {
    const files = [];
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const file = path.join(directory, entry.name);
        if (entry.isDirectory() && !ignoredDirectories.has(entry.name)) {
            files.push(...(await collectSources(file)));
        } else if (
            entry.isFile() &&
            /\.tsx?$/.test(entry.name) &&
            !/\.(?:spec|test)\.tsx?$/.test(entry.name)
        ) {
            files.push(file);
        }
    }
    return files.sort();
}

/**
 * Extracts imports and re-exports from the TypeScript syntax tree. Ignore comments and example
 * strings. Type imports, dynamic imports, import assignments, and type queries count as
 * architectural dependencies even if the bundler removes them.
 * @param {string} file Source name for diagnostics.
 * @param {string} text Source text.
 * @returns {SourceReference[]} Literal module references with line numbers.
 */
function readSourceReferences(file, text) {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    /** @type {SourceReference[]} */
    const references = [];

    /**
     * Inspect a syntax node without executing imported code.
     * @param {ts.Node} node Node in the current source file.
     */
    function visit(node) {
        const specifier = moduleSpecifier(node);
        if (specifier !== undefined) {
            references.push({
                specifier,
                line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
            });
        }
        ts.forEachChild(node, visit);
    }

    visit(source);
    return references;
}

/**
 * Reject SDK and cross-adapter imports. Relative references within the importing adapter
 * may load its own views lazily. Resolve parent segments before comparing directory names.
 * @param {string} file Absolute path of the importing file.
 * @param {string} specifier Module reference from the syntax tree.
 * @param {string} integrations Absolute path to the integrations directory.
 * @returns {boolean} Whether the reference breaks isolation of the base UI.
 */
function isIntegrationReference(file, specifier, integrations) {
    const normalized = specifier.replaceAll('\\', '/');
    if (
        /^@ui-sdk(?:\/|$)/.test(normalized) ||
        /^@ui\/integrations(?:\/|$)/.test(normalized) ||
        /^@iexexchanger\/iex-ui-source\/integrations(?:\/|$)/.test(normalized)
    ) {
        return true;
    }
    if (!normalized.startsWith('.') && !path.isAbsolute(normalized)) return false;
    const target = path.resolve(path.dirname(file), normalized);
    if (!isWithin(target, integrations)) return false;
    if (!isWithin(file, integrations)) return true;
    const owner = path.relative(integrations, file).split(path.sep)[0];
    return !isWithin(target, path.join(integrations, owner));
}

/**
 * Checks that distributed Angular primitives stay independent of optional runtimes.
 * @param {string} root Checkout root.
 * @returns {Promise<{files: number, optionalFiles: number, moduleReferences: number}>} Summary of
 *   the sources inspected.
 */
export async function verifyIntegrationSources(root) {
    const uiRoot = path.resolve(root, 'packages/ui');
    const integrations = path.join(uiRoot, 'integrations');
    const sdkIntegration = path.join(integrations, 'ui-sdk');
    const sources = await collectSources(uiRoot);
    if (!sources.includes(path.join(uiRoot, 'index.ts'))) {
        throw new Error('Missing root barrel file packages/ui/index.ts.');
    }
    let files = 0;
    let optionalFiles = 0;
    let moduleReferences = 0;
    for (const file of sources) {
        if (isWithin(file, sdkIntegration)) {
            optionalFiles += 1;
            continue;
        }
        files += 1;
        const references = readSourceReferences(file, await readFile(file, 'utf8'));
        moduleReferences += references.length;
        for (const reference of references) {
            if (isIntegrationReference(file, reference.specifier, integrations)) {
                throw new Error(
                    `Optional integration boundary violation at ${path.relative(root, file)}:${reference.line} → ${reference.specifier}`,
                );
            }
        }
    }
    return { files, optionalFiles, moduleReferences };
}

/**
 * Normalizes metafile separators independently of the current operating system.
 * @param {string} value Path from browser-stats.json.
 * @returns {string} POSIX path with dot and parent segments resolved.
 */
function normalizeBuildPath(value) {
    return path.posix.normalize(value.replaceAll('\\', '/'));
}

/**
 * Recognizes both npm paths and direct pnpm virtual store paths.
 * @param {string} value Input path or external import.
 * @returns {boolean} Whether the path belongs to the @ui-sdk scope.
 */
function isSdkPath(value) {
    return /(?:^|\/)@ui-sdk(?:\/|\+)/.test(normalizeBuildPath(value));
}

/**
 * Validate imports before traversal so malformed JSON cannot look like an empty dependency list.
 * @param {unknown} value Unvalidated imports field.
 * @param {string} file Output name for diagnostics.
 * @returns {OutputImport[]} Checked dependencies, including dynamic imports.
 */
function parseOutputImports(value, file) {
    if (value === undefined) {
        return [];
    }
    if (!Array.isArray(value)) {
        throw new Error(`Invalid imports in build stats for ${file}`);
    }
    /** @type {OutputImport[]} */
    const imports = [];
    for (const entry of value) {
        if (
            !isRecord(entry) ||
            typeof entry['path'] !== 'string' ||
            !entry['path'] ||
            typeof entry['kind'] !== 'string' ||
            !entry['kind'] ||
            (entry['external'] !== undefined && typeof entry['external'] !== 'boolean')
        ) {
            throw new Error(`Invalid import reference in build stats for ${file}`);
        }
        imports.push({
            path: entry['path'],
            kind: entry['kind'],
            external: entry['external'] === true,
        });
    }
    return imports;
}

/**
 * Keep only SDK inputs that contributed bytes to the output. Ignore tree-shaken entries with zero
 * bytes. Without input metadata, JavaScript isolation cannot be verified.
 * @param {unknown} value Unvalidated inputs field.
 * @param {string} file Emitted file name.
 * @param {boolean} javascript Whether JavaScript input provenance is required.
 * @returns {string[]} Paths to included SDK code.
 */
function parseSdkInputs(value, file, javascript) {
    if (value === undefined && !javascript) {
        return [];
    }
    if (!isRecord(value)) {
        throw new Error(`Invalid inputs in build stats for ${file}`);
    }
    const sdkInputs = [];
    for (const [input, metadata] of Object.entries(value)) {
        if (
            !isRecord(metadata) ||
            typeof metadata['bytesInOutput'] !== 'number' ||
            !Number.isFinite(metadata['bytesInOutput']) ||
            metadata['bytesInOutput'] < 0
        ) {
            throw new Error(`Invalid bytesInOutput in build stats for ${file} → ${input}`);
        }
        if (metadata['bytesInOutput'] > 0 && isSdkPath(input)) {
            sdkInputs.push(normalizeBuildPath(input));
        }
    }
    return sdkInputs;
}

/**
 * Validates the metafile structure and builds an unambiguous path index.
 * @param {unknown} value Parsed production browser statistics.
 * @returns {Map<string, BuildOutput>} Validated metadata for every output.
 */
function parseBuildOutputs(value) {
    if (!isRecord(value) || !isRecord(value['outputs'])) {
        throw new Error('Invalid build stats. Expected an outputs object.');
    }
    /** @type {Map<string, BuildOutput>} */
    const outputs = new Map();
    for (const [file, rawOutput] of Object.entries(value['outputs'])) {
        if (!isRecord(rawOutput)) {
            throw new Error(`Invalid build stats output for ${file}`);
        }
        const name = normalizeBuildPath(file);
        if (outputs.has(name)) {
            throw new Error(`Duplicate normalized output in build stats: ${name}`);
        }
        const entryPoint = rawOutput['entryPoint'];
        if (entryPoint !== undefined && typeof entryPoint !== 'string') {
            throw new Error(`Invalid entryPoint in build stats for ${file}`);
        }
        const javascript = /\.(?:c|m)?js$/.test(name);
        outputs.set(name, {
            entryPoint: typeof entryPoint === 'string' ? normalizeBuildPath(entryPoint) : null,
            imports: parseOutputImports(rawOutput['imports'], file),
            sdkInputs: parseSdkInputs(rawOutput['inputs'], file, javascript),
            javascript,
        });
    }
    return outputs;
}

/**
 * Resolves an emitted import by canonical esbuild key or relative path. Treat a missing static
 * chunk as an incomplete graph.
 * @param {Map<string, BuildOutput>} outputs Output index for the build.
 * @param {string} importer Importing file.
 * @param {string} specifier Path in its imports list.
 * @returns {string} Normalized path of an existing output.
 */
function resolveOutputImport(outputs, importer, specifier) {
    const direct = normalizeBuildPath(specifier);
    const relative = normalizeBuildPath(path.posix.join(path.posix.dirname(importer), direct));
    const candidates = specifier.startsWith('.') ? [relative, direct] : [direct, relative];
    for (const candidate of candidates) {
        if (outputs.has(candidate)) {
            return candidate;
        }
    }
    throw new Error(`Unknown static output in build stats: ${importer} → ${specifier}`);
}

/**
 * Checks the static graph reachable from the browser's production entry point.
 * @param {unknown} value Parsed Angular browser-stats.json.
 * @returns {{entryPoints: number, initialJavaScriptOutputs: number, sdkInputFiles: number,
 *   sdkJavaScriptOutputs: number, nonInitialSdkJavaScriptOutputs: number}} Summary of emitted
 *   chunks.
 */
export function verifyIntegrationStats(value) {
    const outputs = parseBuildOutputs(value);
    const entries = [...outputs].filter(
        ([, output]) =>
            output.javascript &&
            output.entryPoint !== null &&
            /(?:^|\/)main\.ts$/.test(output.entryPoint),
    );
    if (entries.length === 0) {
        throw new Error('Browser stats contain no JavaScript entry point for main.ts.');
    }
    const initial = new Set();
    const pending = entries.map(([name]) => name);
    while (pending.length > 0) {
        const file = pending.pop();
        if (file === undefined || initial.has(file)) {
            continue;
        }
        const output = outputs.get(file);
        if (!output) {
            throw new Error(`Unknown initial output in build stats: ${file}`);
        }
        initial.add(file);
        if (output.javascript && output.sdkInputs.length > 0) {
            throw new Error(
                `The initial JavaScript includes SDK code: ${file} → ${output.sdkInputs[0]}`,
            );
        }
        for (const dependency of output.imports) {
            if (dependency.kind === 'dynamic-import') {
                continue;
            }
            if (dependency.external) {
                if (output.javascript && isSdkPath(dependency.path)) {
                    throw new Error(
                        `The initial JavaScript includes an external SDK import: ${file} → ${dependency.path}`,
                    );
                }
                continue;
            }
            pending.push(resolveOutputImport(outputs, file, dependency.path));
        }
    }

    const sdkOutputs = [...outputs].filter(
        ([, output]) => output.javascript && output.sdkInputs.length > 0,
    );
    return {
        entryPoints: entries.length,
        initialJavaScriptOutputs: [...initial].filter((file) => outputs.get(file)?.javascript)
            .length,
        sdkInputFiles: new Set(sdkOutputs.flatMap(([, output]) => output.sdkInputs)).size,
        sdkJavaScriptOutputs: sdkOutputs.length,
        nonInitialSdkJavaScriptOutputs: sdkOutputs.filter(([file]) => !initial.has(file)).length,
    };
}

/**
 * Check the build graph first when supplied so invalid data fails fast. Always verify the sources
 * before reporting success. Print aggregate counts only.
 * @returns {Promise<void>} Completion of the JSON write to stdout.
 */
async function main() {
    const args = process.argv.slice(2);
    if (args.length !== 0 && (args.length !== 2 || args[0] !== '--stats' || !args[1])) {
        throw new Error('Usage: node tools/verify-integrations.mjs [--stats browser-stats.json]');
    }
    const root = fileURLToPath(new URL('../', import.meta.url));
    let build;
    if (args[1]) {
        /** @type {unknown} */
        const stats = JSON.parse(await readFile(path.resolve(args[1]), 'utf8'));
        build = verifyIntegrationStats(stats);
    }
    const sources = await verifyIntegrationSources(root);
    process.stdout.write(`${JSON.stringify({ ok: true, sources, build })}\n`);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
    main().catch((error) => {
        const message =
            error instanceof Error
                ? error.message
                : 'Unknown error while checking integration boundaries.';
        process.stderr.write(`${JSON.stringify({ ok: false, error: message })}\n`);
        process.exitCode = 1;
    });
}
