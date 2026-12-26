// @ts-check
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';
import { verifyIntegrationSources, verifyIntegrationStats } from './verify-integrations.mjs';

/** @typedef {{path: string, kind: string, external?: boolean}} FixtureImport */
/** @typedef {{inputs: Record<string, {bytesInOutput: number}>, entryPoint?: string, imports?: FixtureImport[]}} FixtureOutput */
/** @typedef {{outputs: Record<string, FixtureOutput>}} FixtureStats */

/** @type {string[]} */
const temporaryRoots = [];
const execute = promisify(execFile);
const guardScript = resolve('tools/verify-integrations.mjs');

/**
 * Remove only the temporary checkouts created by these tests.
 */
afterEach(async () => {
    await Promise.all(
        temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
    );
});

/**
 * Builds a library with an independent core and a separate SDK search adapter.
 * @param {Record<string, string>} [extraFiles] Extra sources for the case under test.
 * @returns {Promise<string>} Temporary checkout isolated from the working tree.
 */
async function sourceFixture(extraFiles = {}) {
    const root = await mkdtemp(join(tmpdir(), 'iex-ui-integrations-'));
    temporaryRoots.push(root);
    const files = {
        'packages/ui/index.ts': "export * from './core/theme';",
        'packages/ui/core/theme/index.ts': 'export type Theme = "light" | "dark";',
        'packages/ui/components/button/button.ts': 'export const button = true;',
        'packages/ui/utils/focus.ts': 'export const focus = true;',
        'packages/ui/integrations/ui-sdk/index.ts':
            "export { definePrimitive } from '@ui-sdk/core';",
        ...extraFiles,
    };
    for (const [name, text] of Object.entries(files)) {
        const file = join(root, name);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, text);
    }
    return root;
}

/**
 * Models the static chain main → shared → neutral and a lazy search route. Nest files in
 * browser/chunks to exercise real path resolution.
 * @returns {FixtureStats} Independent fixture representing the emitted JavaScript graph.
 */
function productionStats() {
    return {
        outputs: {
            'browser/main.js': {
                entryPoint: 'apps/verification/src/main.ts',
                inputs: { 'apps/verification/src/main.ts': { bytesInOutput: 80 } },
                imports: [
                    { path: 'browser/chunks/shared.js', kind: 'import-statement' },
                    { path: 'browser/sdk-text.js', kind: 'dynamic-import' },
                    { path: 'external-library', kind: 'import-statement', external: true },
                ],
            },
            'browser/chunks/shared.js': {
                inputs: { 'packages/ui/core/theme/theme.service.ts': { bytesInOutput: 100 } },
                imports: [{ path: './neutral.js', kind: 'import-statement' }],
            },
            'browser/chunks/neutral.js': {
                inputs: { 'packages/ui/utils/typeahead.ts': { bytesInOutput: 50 } },
                imports: [{ path: '../main.js', kind: 'import-statement' }],
            },
            'browser/sdk-text.js': {
                entryPoint: 'apps/verification/src/sdk-text-fixture.component.ts',
                inputs: {
                    'apps/verification/src/sdk-text-fixture.component.ts': { bytesInOutput: 150 },
                },
                imports: [{ path: 'browser/chunks/sdk.js', kind: 'import-statement' }],
            },
            'browser/chunks/sdk.js': {
                inputs: {
                    'node_modules/.pnpm/@ui-sdk+core@0.1.0-beta.6/node_modules/@ui-sdk/core/index.js':
                        {
                            bytesInOutput: 200,
                        },
                },
            },
        },
    };
}

/**
 * Requires an output in the fixture so a misspelled chunk name fails the test.
 * @param {FixtureStats} stats Build graph for this case.
 * @param {string} name Emitted file path.
 * @returns {FixtureOutput} Metadata for the existing output.
 */
function output(stats, name) {
    const result = stats.outputs[name];
    if (!result) {
        throw new Error(`Missing fixture output: ${name}`);
    }
    return result;
}

describe('Optional UI SDK boundary in source files', () => {
    it('allows a lazy view within an adapter but rejects imports across adapters', async () => {
        const root = await sourceFixture({
            'packages/ui/integrations/devtools/index.ts':
                "export const load = () => import('./panel');",
            'packages/ui/integrations/devtools/panel.ts': 'export const panel = true;',
        });
        await expect(verifyIntegrationSources(root)).resolves.toMatchObject({ files: 6 });
        await writeFile(
            join(root, 'packages/ui/integrations/devtools/panel.ts'),
            "export * from '../ui-sdk';",
        );
        await expect(verifyIntegrationSources(root)).rejects.toThrow('boundary violation');
    });

    it('permits SDK imports only in the integration module and keeps the core independent', async () => {
        const root = await sourceFixture();
        await expect(verifyIntegrationSources(root)).resolves.toMatchObject({
            files: 4,
            optionalFiles: 1,
        });
    });

    it('ignores comments, strings, documentation, and tests when checking source imports', async () => {
        const root = await sourceFixture({
            'packages/ui/components/button/button.ts': `
                // import { definePrimitive } from '@ui-sdk/core';
                export const example = "export * from '@ui/integrations/ui-sdk'";
            `,
            'packages/ui/components/button/button.spec.ts': "import '@ui-sdk/core';",
            'packages/ui/core/theme/theme.test.ts': "import '@ui/integrations/ui-sdk';",
            'packages/ui/components/button/docs/example.ts': "import '@ui-sdk/core';",
            'packages/ui/components/button/README.md': "import '@ui-sdk/core';",
        });
        await expect(verifyIntegrationSources(root)).resolves.toMatchObject({ files: 4 });
    });

    it.each([
        ['static import', "import { definePrimitive } from '@ui-sdk/core';"],
        ['side effect import', "import '@ui-sdk/core';"],
        ['type import', "import type { Primitive } from '@ui-sdk/core';"],
        ['reexport', "export { definePrimitive } from '@ui-sdk/core';"],
        ['import type query', "export type Api = import('@ui-sdk/core').Api;"],
        ['dynamic import', "export const load = () => import('@ui-sdk/core');"],
        ['template import', 'export const load = () => import(`@ui-sdk/core`);'],
        ['require', "export const sdk = require('@ui-sdk/core');"],
        ['integration alias', "export * from '@ui/integrations/ui-sdk';"],
        ['relative integration', "export * from '../../integrations/ui-sdk';"],
        ['normalized relative path', "export * from '../../core/../integrations/ui-sdk/index.js';"],
    ])('rejects %s in a standard component', async (_label, source) => {
        const root = await sourceFixture({ 'packages/ui/components/button/button.ts': source });
        await expect(verifyIntegrationSources(root)).rejects.toThrow(/button\.ts/);
    });

    it('rejects optional integration re-exports from the root barrel', async () => {
        const root = await sourceFixture({
            'packages/ui/index.ts': "export * from './integrations/ui-sdk';",
        });
        await expect(verifyIntegrationSources(root)).rejects.toThrow(/index\.ts/);
    });
});

describe('Optional UI SDK boundary in production JavaScript', () => {
    it('follows transitive static imports and leaves the SDK behind a dynamic import', () => {
        expect(verifyIntegrationStats(productionStats())).toMatchObject({
            entryPoints: 1,
            initialJavaScriptOutputs: 3,
            sdkInputFiles: 1,
            sdkJavaScriptOutputs: 1,
            nonInitialSdkJavaScriptOutputs: 1,
        });
    });

    it('detects the SDK three levels deep in static dependencies', () => {
        const stats = productionStats();
        output(stats, 'browser/chunks/neutral.js').imports = [
            { path: './sdk.js', kind: 'import-statement' },
        ];
        expect(() => verifyIntegrationStats(stats)).toThrow(/initial.*SDK|SDK.*initial/);
    });

    it.each([
        'node_modules/@ui-sdk/core/dist/index.js',
        'node_modules/.pnpm/@ui-sdk+core@0.1.0-beta.6/dist/index.js',
        'C:\\work\\node_modules\\@ui-sdk\\core\\index.js',
    ])('recognizes emitted SDK input %s', (input) => {
        const stats = productionStats();
        output(stats, 'browser/chunks/neutral.js').inputs[input] = { bytesInOutput: 10 };
        expect(() => verifyIntegrationStats(stats)).toThrow(/initial.*SDK|SDK.*initial/);
    });

    it('ignores inputs fully removed by tree shaking', () => {
        const stats = productionStats();
        output(stats, 'browser/main.js').inputs['node_modules/@ui-sdk/core/unused.js'] = {
            bytesInOutput: 0,
        };
        expect(verifyIntegrationStats(stats).initialJavaScriptOutputs).toBe(3);
    });

    it('rejects external static SDK imports in initial chunks', () => {
        const stats = productionStats();
        output(stats, 'browser/chunks/neutral.js').imports = [
            { path: '@ui-sdk/core', kind: 'import-statement', external: true },
        ];
        expect(() => verifyIntegrationStats(stats)).toThrow(/initial.*SDK|SDK.*initial/);
    });

    it('requires main.ts for a successful production check', () => {
        const stats = productionStats();
        delete output(stats, 'browser/main.js').entryPoint;
        expect(() => verifyIntegrationStats(stats)).toThrow(/main\.ts/);
    });

    it('rejects incomplete graphs as evidence of SDK isolation', () => {
        const stats = productionStats();
        delete stats.outputs['browser/chunks/neutral.js'];
        expect(() => verifyIntegrationStats(stats)).toThrow(/neutral\.js/);
    });

    it.each([null, [], {}, { outputs: [] }, { outputs: { 'main.js': { inputs: [] } } }])(
        'rejects malformed build stats',
        (stats) => {
            expect(() => verifyIntegrationStats(stats)).toThrow(/stats|outputs|inputs/i);
        },
    );
});

describe('Optional integration verification CLI', () => {
    it('reads the specified stats file and prints concise JSON from a different working directory', async () => {
        const root = await sourceFixture();
        const statsFile = join(root, 'browser-stats.json');
        await writeFile(statsFile, JSON.stringify(productionStats()));

        const result = await execute(process.execPath, [guardScript, '--stats', statsFile], {
            cwd: root,
        });
        /** @type {unknown} */
        const report = JSON.parse(result.stdout);

        expect(result.stderr).toBe('');
        expect(report).toMatchObject({
            ok: true,
            build: { initialJavaScriptOutputs: 3, sdkInputFiles: 1, sdkJavaScriptOutputs: 1 },
        });
        expect(result.stdout).not.toContain('outputs');
    });

    it('returns a nonzero exit code when the CLI finds the SDK in the initial bundle', async () => {
        const root = await sourceFixture();
        const stats = productionStats();
        output(stats, 'browser/chunks/neutral.js').imports = [
            { path: './sdk.js', kind: 'import-statement' },
        ];
        const statsFile = join(root, 'browser-stats.json');
        await writeFile(statsFile, JSON.stringify(stats));

        await expect(
            execute(process.execPath, [guardScript, '--stats', statsFile], { cwd: root }),
        ).rejects.toMatchObject({
            code: 1,
            stdout: '',
            stderr: expect.stringContaining('initial JavaScript'),
        });
    });
});
