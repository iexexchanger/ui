// @ts-check
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const execute = promisify(execFile);

/**
 * Bundle the AOT sources used in unit tests. Retain the namespace to check every runtime export.
 * Keep Angular external but include the SDK in the dependency graph.
 * @param {string} entrypoint Extensionless path relative to packages/ui.
 * @returns {Promise<readonly string[]>} Modules contributing bytes to the emitted JavaScript.
 */
async function emittedModules(entrypoint) {
    const entry = resolve(root, 'dist/test-ui', `${entrypoint}.js`);
    // Run the bundler in a separate Node process so TextEncoder never mixes with jsdom's
    // Uint8Array. Leave Angular test globals untouched.
    const script = `
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const angularBuildRequire = createRequire(require.resolve('@angular/build/package.json'));
const esbuild = angularBuildRequire('esbuild');
const result = await esbuild.build({
        stdin: {
            contents: ${JSON.stringify(`import * as capability from ${JSON.stringify(entry)};\nglobalThis.__iexCapability = capability;`)},
            resolveDir: ${JSON.stringify(root)},
            sourcefile: 'integration-capability-entry.js',
        },
        absWorkingDir: ${JSON.stringify(root)},
        bundle: true,
        write: false,
        metafile: true,
        treeShaking: true,
        platform: 'browser',
        format: 'esm',
        external: ['@angular/*'],
        logLevel: 'silent',
    });
console.log(JSON.stringify([...new Set(
        Object.values(result.metafile.outputs).flatMap((output) =>
            Object.entries(output.inputs)
                .filter(([, input]) => input.bytesInOutput > 0)
                .map(([path]) => path.replaceAll('\\\\', '/')),
        ),
    )]));`;
    const { stdout } = await execute(process.execPath, ['--input-type=module', '--eval', script], {
        cwd: root,
    });
    const modules = /** @type {unknown} */ (JSON.parse(stdout));
    if (!Array.isArray(modules) || !modules.every((path) => typeof path === 'string')) {
        throw new Error('The bundler did not return the list of emitted modules.');
    }
    return modules;
}

/**
 * Keep other integrations and Angular components out of a single adapter's bundle. Shared
 * utilities such as the typeahead factory token remain available.
 * @param {readonly string[]} modules Modules emitted for the browser.
 * @param {string} entrypoint Selected adapter without its extension.
 */
function expectIsolatedAdapter(modules, entrypoint) {
    const adapters = modules.filter((path) => path.startsWith('dist/test-ui/integrations/'));
    expect(adapters).toEqual(['dist/test-ui/integrations/ui-sdk/' + entrypoint + '.js']);
    expect(modules.some((path) => path.includes('/components/'))).toBe(false);
    expect(modules.some((path) => path.startsWith('dist/test-ui/core/'))).toBe(false);
}

describe('Independent public entry points', () => {
    /**
     * Each adapter has a dedicated source package entry point.
     */
    it('preserves separate entry points for all SDK adapters', async () => {
        const source = await readFile(resolve(root, 'packages/ui/package.json'), 'utf8');
        const manifest = /** @type {unknown} */ (JSON.parse(source));
        if (typeof manifest !== 'object' || manifest === null || !('exports' in manifest)) {
            throw new Error('The source package has no export map.');
        }
        const exports = manifest.exports;
        if (typeof exports !== 'object' || exports === null) {
            throw new Error('The export map must be an object.');
        }

        for (const name of ['text', 'typeahead', 'async-options', 'resize', 'spatial']) {
            const path = './integrations/ui-sdk/' + name;
            expect(exports).toHaveProperty([path], path + '.ts');
        }
    });

    /**
     * Search and highlighting should include only the SDK text modules.
     */
    it('bundles only SDK text modules for search and highlighting', async () => {
        const modules = await emittedModules('integrations/ui-sdk/text');
        const sdkModules = modules.filter((path) => path.includes('/@ui-sdk/core/'));

        expect(sdkModules.length).toBeGreaterThan(0);
        expect(
            sdkModules.every((path) => path.includes('/@ui-sdk/core/dist/foundation/text/')),
        ).toBe(true);
        expectIsolatedAdapter(modules, 'text');
    });

    /**
     * Check that loading pages works independently of a particular selection field.
     */
    it('loads paginated options without UI components', async () => {
        const modules = await emittedModules('integrations/ui-sdk/async-options');

        expect(modules.some((path) => path.endsWith('/foundation/lists/async-options.js'))).toBe(
            true,
        );
        expectIsolatedAdapter(modules, 'async-options');
    });

    /**
     * The typeahead provider loads the SDK implementation independently of the controls that
     * inject its factory.
     */
    it('imports the typeahead factory without Select', async () => {
        const modules = await emittedModules('integrations/ui-sdk/typeahead');

        expect(modules.some((path) => path.endsWith('/foundation/text/typeahead.js'))).toBe(true);
        expect(modules).toContain('dist/test-ui/utils/typeahead.js');
        expectIsolatedAdapter(modules, 'typeahead');
    });
});
