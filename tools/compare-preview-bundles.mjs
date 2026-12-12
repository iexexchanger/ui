// @ts-check
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import ts from 'typescript';

/** @typedef {{ bytes: number, entryPoint?: string, imports?: { path: string, kind: string, external?: boolean }[] }} BuildOutput */
/** @typedef {{ outputs: Record<string, BuildOutput> }} BuildStats */

/**
 * Indexes real entry points and rejects ambiguous build manifests.
 * @param {readonly [string, BuildOutput][]} entries Outputs of the same kind.
 * @param {string} suffix Source suffix to strip from the family name.
 * @param {string} kind Output kind for diagnostics.
 * @returns {Map<string, string>} Family or section names mapped to emitted files.
 */
function indexOutputs(entries, suffix, kind) {
    /** @type {Map<string, string>} */
    const indexed = new Map();
    for (const [file, output] of entries) {
        if (!output.entryPoint) throw new Error(`Missing entryPoint for ${kind} output ${file}`);
        const name = path.basename(output.entryPoint, suffix);
        if (indexed.has(name)) throw new Error(`Duplicate ${kind} output: ${name}`);
        indexed.set(name, file);
    }
    return indexed;
}

/**
 * Reads family and section names without executing TypeScript. The baseline uses these names to
 * locate required section chunks. Newer builds still need detailed examples even without a
 * preview.
 * @param {string} project Checkout being measured.
 * @returns {Promise<Map<string, string>>} Families and their example sections.
 */
async function readFamilySections(project) {
    /** @type {Map<string, string>} */
    const families = new Map();
    const catalogPath = path.join(project, 'apps/app/src/app/component-catalog.generated.ts');
    if (!existsSync(catalogPath)) return families;
    const source = ts.createSourceFile(
        catalogPath,
        await readFile(catalogPath, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
    );
    for (const statement of source.statements) {
        if (!ts.isVariableStatement(statement)) continue;
        for (const declaration of statement.declarationList.declarations) {
            if (
                declaration.name.getText(source) !== 'COMPONENT_CATALOG' ||
                !declaration.initializer ||
                !ts.isArrayLiteralExpression(declaration.initializer)
            )
                continue;
            for (const entry of declaration.initializer.elements) {
                if (!ts.isObjectLiteralExpression(entry))
                    throw new Error('The catalog must declare component families as literals.');
                /**
                 * Accept only a literal string in the generated manifest.
                 * @param {string} name Field to read.
                 * @returns {string | null} The literal value if present.
                 */
                const field = (name) => {
                    const property = entry.properties.find(
                        (value) =>
                            ts.isPropertyAssignment(value) &&
                            value.name.getText(source).replace(/['"]/g, '') === name,
                    );
                    return property &&
                        ts.isPropertyAssignment(property) &&
                        ts.isStringLiteralLike(property.initializer)
                        ? property.initializer.text
                        : null;
                };
                const name = field('name');
                const section = field('section');
                if (!name || !section || families.has(name))
                    throw new Error('Invalid catalog family.');
                families.set(name, section);
            }
        }
    }
    if (families.size === 0) throw new Error(`COMPONENT_CATALOG was not found in ${catalogPath}`);
    return families;
}

/**
 * Compares two Angular production builds generated with --stats-json and the same lockfile. Vary
 * only previews and the family loading boundary. Count static dependencies, CSS, the loaded shell,
 * and required examples once each. Exclude unrelated families and optional actions such as View
 * Code to measure the initial visit.
 *
 * Run node tools/compare-preview-bundles.mjs <before/dist/apps/app> <after/dist/apps/app>
 * <report.json>
 * @param {string} directory
 */
export async function readBuild(directory) {
    const root = path.resolve(directory);
    const project = path.resolve(root, '../../..');
    /** @type {BuildStats} */
    const stats = JSON.parse(await readFile(path.join(root, 'browser-stats.json'), 'utf8'));
    const html = await readFile(path.join(root, 'browser/index.html'), 'utf8');
    const lock = await readFile(path.join(project, 'pnpm-lock.yaml'));
    const lockHash = createHash('sha256').update(lock).digest('hex');

    // Verify the demo, library sources, and build settings as well as dependencies. Only preview
    // implementations and the ComponentPage loading boundary may differ from the baseline.
    const sourceHash = createHash('sha256');
    const comparedImplementationFiles = new Set([
        'apps/app/src/app/demo/component-preview.component.ts',
        'apps/app/src/app/demo/component-preview.component.html',
        'apps/app/src/app/demo/component-page.component.ts',
        'apps/app/src/app/demo/component-page.component.html',
    ]);
    /** @param {string} relative */
    async function hashDirectory(relative) {
        const entries = await readdir(path.join(project, relative), { withFileTypes: true });
        for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
            const file = `${relative}/${entry.name}`;
            if (entry.isDirectory()) {
                await hashDirectory(file);
            } else if (
                !comparedImplementationFiles.has(file) &&
                !/\.spec\.[cm]?[jt]s$/.test(file) &&
                /\.(?:[cm]?[jt]s|html|css|s[ac]ss|less|json)$/.test(file)
            ) {
                sourceHash
                    .update(file)
                    .update('\0')
                    .update(await readFile(path.join(project, file)));
            }
        }
    }
    for (const relative of ['apps/app/src', 'packages/ui']) await hashDirectory(relative);
    // Include the app tsconfig and PostCSS settings. Both affect production output even when the
    // root tsconfig matches.
    const configuration = [
        'angular.json',
        'tsconfig.json',
        'apps/app/tsconfig.app.json',
        'package.json',
        'pnpm-workspace.yaml',
    ];
    for (const directory of ['', 'apps/app/']) {
        for (const name of [
            '.postcssrc.json',
            'postcss.config.js',
            'postcss.config.cjs',
            'postcss.config.mjs',
            '.browserslistrc',
            'browserslist',
        ]) {
            const file = `${directory}${name}`;
            if (existsSync(path.join(project, file))) configuration.push(file);
        }
    }
    for (const file of configuration.sort()) {
        sourceHash
            .update(file)
            .update('\0')
            .update(await readFile(path.join(project, file)));
    }
    const sharedSourceHash = sourceHash.digest('hex');

    // Read the shipped HTML so the check works with any main and polyfill file names.
    const initial = [...html.matchAll(/(?:src|href)="([^"?#]+\.(?:js|css))"/g)]
        .map((match) => match[1])
        .filter((file) => !/^(?:https?:)?\/\//.test(file));
    if (!initial.some((file) => stats.outputs[file]?.entryPoint?.endsWith('/main.ts'))) {
        throw new Error(`No browser entry point in index.html under ${root}`);
    }

    /** @param {string[]} starts */
    function staticClosure(starts) {
        const visited = new Set();
        /** @param {string} file */
        function visit(file) {
            if (visited.has(file)) return;
            const output = stats.outputs[file];
            if (!output) throw new Error(`Unknown output ${file} in ${root}`);
            visited.add(file);
            for (const dependency of output.imports ?? []) {
                if (
                    !dependency.external &&
                    ['import-statement', 'require-call', 'import-rule'].includes(dependency.kind)
                ) {
                    // A missing local chunk means the graph is incomplete. Exclude dynamic imports
                    // and external URLs.
                    visit(dependency.path);
                }
            }
        }
        starts.forEach(visit);
        return [...visited].sort();
    }

    const browserDirectory = path.join(root, 'browser');
    /** @type {Map<string, {raw: number, gzip: number}>} */
    const measuredFiles = new Map();

    /**
     * Measure published files because Angular can extract license comments after esbuild runs.
     * Cache only lengths shared across routes in one build.
     * @param {string} file Resource path relative to the browser directory.
     * @returns {Promise<{raw: number, gzip: number}>} Raw and level-nine gzip sizes in bytes.
     */
    async function measureFile(file) {
        const cached = measuredFiles.get(file);
        if (cached) return cached;
        const contents = await readFile(path.join(browserDirectory, file));
        const size = {
            raw: contents.byteLength,
            gzip: gzipSync(contents, { level: 9 }).byteLength,
        };
        measuredFiles.set(file, size);
        return size;
    }

    /**
     * Totals static dependencies, counting each shared chunk once per route.
     * @param {string[]} starts Initial route resources.
     * @returns {Promise<{rawBytes: number, gzipBytes: number, files: string[]}>} Totals and the
     *   files counted.
     */
    async function measure(starts) {
        const files = staticClosure(starts);
        const sizes = await Promise.all(files.map(measureFile));
        return {
            rawBytes: sizes.reduce((sum, size) => sum + size.raw, 0),
            gzipBytes: sizes.reduce((sum, size) => sum + size.gzip, 0),
            files,
        };
    }

    const page = Object.entries(stats.outputs).find(([, output]) =>
        output.entryPoint?.endsWith('/demo/component-page.component.ts'),
    );
    if (!page) throw new Error(`No documentation route in ${root}`);
    const previews = Object.entries(stats.outputs).filter(
        ([, output]) =>
            output.entryPoint?.includes('/demo/previews/') &&
            output.entryPoint.endsWith('-preview.component.ts'),
    );
    const exampleEntries = Object.entries(stats.outputs).filter(([, output]) =>
        output.entryPoint?.match(/\/demo\/examples\/[^/]+-examples\.component\.ts$/),
    );
    const sectionEntries = Object.entries(stats.outputs).filter(([, output]) =>
        output.entryPoint?.match(
            /\/pages\/(foundations|forms|overlays|data-display)-page\.component\.ts$/,
        ),
    );
    const previewByName = indexOutputs(previews, '-preview.component.ts', 'preview');
    const exampleByName = indexOutputs(exampleEntries, '-examples.component.ts', 'examples');
    const sectionByName = indexOutputs(sectionEntries, '-page.component.ts', 'section');
    /** @type {'family' | 'section' | 'embedded'} */
    let exampleLoading = 'embedded';
    if (exampleEntries.length > 0) exampleLoading = 'family';
    else if (sectionEntries.length > 0) exampleLoading = 'section';
    const familySections = await readFamilySections(project);
    /** @type {Record<string, Awaited<ReturnType<typeof measure>>>} */
    const routes = {};
    const families = new Set([
        ...familySections.keys(),
        ...previewByName.keys(),
        ...exampleByName.keys(),
    ]);
    for (const name of families) {
        const preview = previewByName.get(name);
        const example =
            exampleLoading === 'family'
                ? exampleByName.get(name)
                : sectionByName.get(familySections.get(name) ?? '');
        if (exampleLoading !== 'embedded' && !example) {
            throw new Error(`Missing required examples output for family ${name} in ${root}`);
        }
        routes[name] = await measure([
            ...initial,
            page[0],
            ...(preview ? [preview] : []),
            ...(example ? [example] : []),
        ]);
    }
    const initialSize = await measure(initial);
    const pageSize = await measure([...initial, page[0]]);
    const pageChunkSize = await measureFile(page[0]);

    // The aggregate also includes lazy resources outside the measured routes. Use their sizes on
    // disk, including nested files.
    const entries = await readdir(browserDirectory, { recursive: true, withFileTypes: true });
    const emittedSizes = await Promise.all(
        entries
            .filter((entry) => entry.isFile() && /\.(js|css)$/.test(entry.name))
            .map(async (entry) => {
                const absolute = path.join(entry.parentPath, entry.name);
                const file = path.relative(browserDirectory, absolute).split(path.sep).join('/');
                return measuredFiles.get(file)?.raw ?? (await stat(absolute)).size;
            }),
    );
    return {
        root,
        lockHash,
        sharedSourceHash,
        initial: initialSize,
        componentPage: pageSize,
        componentPageChunkBytes: pageChunkSize.raw,
        previewEntryPoints: previews.length,
        exampleEntryPoints: exampleEntries.length,
        exampleLoading,
        // Skip virtual component CSS outputs already embedded in JavaScript.
        totalOutputBytes: emittedSizes.reduce((sum, bytes) => sum + bytes, 0),
        routes,
    };
}

/** @param {{rawBytes: number, gzipBytes: number}} before @param {{rawBytes: number, gzipBytes: number}} after */
function delta(before, after) {
    return {
        rawBytes: after.rawBytes - before.rawBytes,
        rawPercent: (after.rawBytes / before.rawBytes - 1) * 100,
        gzipBytes: after.gzipBytes - before.gzipBytes,
        gzipPercent: (after.gzipBytes / before.gzipBytes - 1) * 100,
    };
}

/**
 * A monolithic baseline includes previews in the shared page. When both builds load previews
 * lazily, compare the same family on each side so the new preview does not count as entirely new
 * weight.
 * @param {Awaited<ReturnType<typeof readBuild>>} before
 * @param {Awaited<ReturnType<typeof readBuild>>} after
 */
export function compareBuilds(before, after) {
    if (before.lockHash !== after.lockHash) {
        throw new Error('Lockfiles differ. The bundle size change cannot be attributed to previews alone.');
    }
    if (before.sharedSourceHash !== after.sharedSourceHash) {
        throw new Error(
            'Other source files or build settings differ. Synchronize the baseline before comparing previews.',
        );
    }
    if (after.previewEntryPoints === 0) {
        throw new Error('The new build has no lazy previews. Route sizes could not be compared.');
    }
    if (
        Object.keys(before.routes).length > 0 &&
        JSON.stringify(Object.keys(before.routes).sort()) !==
            JSON.stringify(Object.keys(after.routes).sort())
    ) {
        throw new Error('Preview sets differ. Both builds must cover the same routes.');
    }
    return {
        recordedAt: new Date().toISOString(),
        method: 'Production Angular build; static import closure; raw bytes and per-file gzip level 9.',
        limitations: [
            'Prepare both builds manually with identical sources and dependencies except for previews and the ComponentPage loading boundary.',
            'The hash checks the current checkout. When preparing each build, verify that the checkout matches the sources used to build it.',
            'JS and CSS totals include required detailed examples and exclude optional interactions, fonts, images, and network latency.',
            'Moving shared chunks can increase the shell size. The report lists that change separately.',
        ],
        before,
        after,
        delta: {
            initial: delta(before.initial, after.initial),
            componentPage: delta(before.componentPage, after.componentPage),
            routes: Object.fromEntries(
                Object.entries(after.routes).map(([name, size]) => [
                    name,
                    delta(before.routes[name] ?? before.componentPage, size),
                ]),
            ),
        },
    };
}

async function main() {
    const [beforeDirectory, afterDirectory, outputFile] = process.argv.slice(2);
    if (!beforeDirectory || !afterDirectory || !outputFile) {
        throw new Error('Supply the before and after directories and the JSON report path.');
    }
    const [before, after] = await Promise.all([
        readBuild(beforeDirectory),
        readBuild(afterDirectory),
    ]);
    const report = compareBuilds(before, after);
    await mkdir(path.dirname(path.resolve(outputFile)), { recursive: true });
    await writeFile(outputFile, `${JSON.stringify(report, null, 2)}\n`);
    console.log(
        JSON.stringify({
            outputFile,
            delta: report.delta.initial,
            previews: after.previewEntryPoints,
        }),
    );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    await main().catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
}
