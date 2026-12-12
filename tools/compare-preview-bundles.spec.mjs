import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { compareBuilds, readBuild } from './compare-preview-bundles.mjs';

/** @type {string[]} */
const temporary = [];
afterEach(async () => {
    await Promise.all(
        temporary.splice(0).map((path) => rm(path, { recursive: true, force: true })),
    );
});

/**
 * Store emitted files and metadata in a temporary checkout. Deliberately misreport output.bytes to
 * verify that measurements use the served assets.
 * @param {{ lazy?: boolean, missing?: boolean, examples?: boolean }} [options]
 */
async function build(options = {}) {
    const project = await mkdtemp(join(tmpdir(), 'iex-ui-preview-bundle-'));
    temporary.push(project);
    const root = join(project, 'dist/apps/app');
    /** @type {Record<string, string>} */
    const resources = {
        'main.js': 'import "./shared.js"; export const shell = 1;',
        'shared.js': 'export const value = "shared";',
        'styles.css': 'button { color: red; }',
        'page.js': 'import "./shared.js"; export const page = "documentation";',
    };
    /** @type {import('./compare-preview-bundles.mjs').BuildStats} */
    const stats = {
        outputs: {
            'main.js': {
                bytes: 9999,
                entryPoint: 'apps/app/src/main.ts',
                imports: [
                    { path: 'shared.js', kind: 'import-statement' },
                    { path: 'external-package', kind: 'import-statement', external: true },
                    { path: 'deferred-action.js', kind: 'dynamic-import' },
                ],
            },
            'shared.js': { bytes: 9999 },
            'styles.css': { bytes: 9999 },
            'page.js': {
                bytes: 9999,
                entryPoint: 'apps/app/src/app/demo/component-page.component.ts',
                imports: [
                    {
                        path: options.missing ? 'missing.js' : 'shared.js',
                        kind: 'import-statement',
                    },
                ],
            },
        },
    };
    if (options.lazy !== false) {
        resources['button.js'] = 'import "./shared.js"; export const button = "preview";';
        stats.outputs['button.js'] = {
            bytes: 9999,
            entryPoint: 'apps/app/src/app/demo/previews/button-preview.component.ts',
            imports: [{ path: 'shared.js', kind: 'import-statement' }],
        };
    }
    if (options.examples) {
        resources['button-examples.js'] =
            'import "./examples-shared.js"; export const examples = 1;';
        resources['examples-shared.js'] = 'export const detailed = "mandatory";';
        stats.outputs['button-examples.js'] = {
            bytes: 9999,
            entryPoint: 'apps/app/src/app/demo/examples/button-examples.component.ts',
            imports: [{ path: 'examples-shared.js', kind: 'import-statement' }],
        };
        stats.outputs['examples-shared.js'] = { bytes: 9999 };
        stats.outputs['page.js']?.imports?.push({
            path: 'button-examples.js',
            kind: 'dynamic-import',
        });
    } else {
        resources['forms.js'] = 'import "./shared.js"; export const forms = "mandatory examples";';
        stats.outputs['forms.js'] = {
            bytes: 9999,
            entryPoint: 'apps/app/src/app/pages/forms-page.component.ts',
            imports: [{ path: 'shared.js', kind: 'import-statement' }],
        };
        stats.outputs['page.js']?.imports?.push({ path: 'forms.js', kind: 'dynamic-import' });
    }
    const files = {
        'package-lock.json': '{"lockfileVersion":3}',
        'pnpm-lock.yaml': 'lockfileVersion: "9.0"\nimporters:\n  .: {}\n',
        'pnpm-workspace.yaml': 'packages:\n  - "apps/*"\n  - "packages/*"\n',
        'package.json': '{"name":"fixture"}',
        'angular.json': '{"version":1}',
        'tsconfig.json': '{}',
        'apps/app/tsconfig.app.json': '{"extends":"../../tsconfig.json"}',
        '.postcssrc.json': '{"plugins":{}}',
        'apps/app/src/main.ts': 'export const main = 1;',
        'apps/app/src/app/component-catalog.generated.ts':
            'export const COMPONENT_CATALOG = [{"name":"button","section":"forms"}];',
        'apps/app/src/locale/messages.en.json': '{"translations":{"label":"Label"}}',
        'packages/ui/button.ts': 'export const button = 1;',
        'dist/apps/app/browser-stats.json': JSON.stringify(stats),
        'dist/apps/app/browser/index.html':
            '<link href="styles.css" rel="stylesheet"><script src="main.js"></script>',
        ...Object.fromEntries(
            Object.entries(resources).map(([name, body]) => [
                `dist/apps/app/browser/${name}`,
                body,
            ]),
        ),
    };
    for (const [name, body] of Object.entries(files)) {
        const file = join(project, name);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, body);
    }
    return { root, project, resources };
}

describe('Preview sizes from production build metadata', () => {
    it('counts the required detailed examples chunk and its dependencies on first visit to a family', async () => {
        const fixture = await build({ examples: true });
        const result = await readBuild(fixture.root);
        expect(result.routes['button'].files).toEqual([
            'button-examples.js',
            'button.js',
            'examples-shared.js',
            'main.js',
            'page.js',
            'shared.js',
            'styles.css',
        ]);
    });

    it('measures required detailed examples for a family without a separate preview', async () => {
        const fixture = await build({ examples: true });
        const statsFile = join(fixture.root, 'browser-stats.json');
        /** @type {import('./compare-preview-bundles.mjs').BuildStats} */
        const stats = JSON.parse(await readFile(statsFile, 'utf8'));
        stats.outputs['textarea-examples.js'] = {
            bytes: 9999,
            entryPoint: 'apps/app/src/app/demo/examples/textarea-examples.component.ts',
            imports: [{ path: 'shared.js', kind: 'import-statement' }],
        };
        await writeFile(statsFile, JSON.stringify(stats));
        await writeFile(
            join(fixture.root, 'browser/textarea-examples.js'),
            'export const textarea = 1;',
        );
        await writeFile(
            join(fixture.project, 'apps/app/src/app/component-catalog.generated.ts'),
            'export const COMPONENT_CATALOG = [{"name":"button","section":"forms"},{"name":"textarea","section":"forms"}];',
        );
        const result = await readBuild(fixture.root);
        expect(result.routes['textarea'].files).toEqual([
            'main.js',
            'page.js',
            'shared.js',
            'styles.css',
            'textarea-examples.js',
        ]);
        expect(result.exampleLoading).toBe('family');
    });

    it('rejects missing required example output to avoid undercounting', async () => {
        const fixture = await build({ examples: true });
        await writeFile(
            join(fixture.project, 'apps/app/src/app/component-catalog.generated.ts'),
            'export const COMPONENT_CATALOG = [{"name":"button","section":"forms"},{"name":"textarea","section":"forms"}];',
        );
        await expect(readBuild(fixture.root)).rejects.toThrow(
            'Missing required examples output for family textarea',
        );
    });

    it('rejects duplicate entry points for the same preview', async () => {
        const fixture = await build();
        const statsFile = join(fixture.root, 'browser-stats.json');
        /** @type {import('./compare-preview-bundles.mjs').BuildStats} */
        const stats = JSON.parse(await readFile(statsFile, 'utf8'));
        const preview = stats.outputs['button.js'];
        if (!preview) throw new Error('The fixture must include a button preview.');
        stats.outputs['duplicate.js'] = preview;
        await writeFile(statsFile, JSON.stringify(stats));
        await expect(readBuild(fixture.root)).rejects.toThrow('Duplicate preview output: button');
    });

    it('includes published JavaScript from nested directories in the total', async () => {
        const fixture = await build();
        const assetDirectory = join(fixture.root, 'browser', 'assets');
        const worker = 'self.onmessage = () => self.postMessage(1);';
        await mkdir(assetDirectory);
        await writeFile(join(assetDirectory, 'worker.js'), worker);
        const report = await readBuild(fixture.root);
        const rootBytes = Object.values(fixture.resources).reduce(
            (bytes, resource) => bytes + Buffer.byteLength(resource), 0,
        );
        expect(report.totalOutputBytes).toBe(rootBytes + Buffer.byteLength(worker));
    });

    it('counts shared chunks once and measures CSS and gzip per HTTP resource', async () => {
        const fixture = await build();
        const result = await readBuild(fixture.root);
        expect(result.routes['button'].files).toEqual([
            'button.js',
            'forms.js',
            'main.js',
            'page.js',
            'shared.js',
            'styles.css',
        ]);
        const bodies = result.routes['button'].files.map((file) =>
            Buffer.from(fixture.resources[file]),
        );
        expect(result.routes['button'].rawBytes).toBe(
            bodies.reduce((sum, body) => sum + body.length, 0),
        );
        expect(result.routes['button'].gzipBytes).toBe(
            bodies.reduce((sum, body) => sum + gzipSync(body, { level: 9 }).length, 0),
        );
        expect(result.totalOutputBytes).toBe(result.routes['button'].rawBytes);
    });

    it('rejects missing static chunks to avoid undercounting', async () => {
        const fixture = await build({ missing: true });
        await expect(readBuild(fixture.root)).rejects.toThrow('Unknown output missing.js');
    });

    it.each([
        'apps/app/tsconfig.app.json',
        '.postcssrc.json',
        'apps/app/src/locale/messages.en.json',
    ])('keeps changes to %s separate from preview size changes', async (file) => {
        const before = await build({ lazy: false });
        const after = await build();
        await writeFile(join(after.project, file), '{}');
        const [left, right] = await Promise.all([readBuild(before.root), readBuild(after.root)]);
        expect(() => compareBuilds(left, right)).toThrow('source files or build settings differ');
    });

    it('compares the same route across lazy builds without substituting an empty shared page', async () => {
        const left = await build();
        const right = await build();
        const report = compareBuilds(await readBuild(left.root), await readBuild(right.root));
        expect(report.delta.routes['button']).toMatchObject({ rawBytes: 0, gzipBytes: 0 });
    });

    it('includes the shared route, shell, and CSS in a monolithic baseline', async () => {
        const left = await build({ lazy: false });
        const right = await build();
        const report = compareBuilds(await readBuild(left.root), await readBuild(right.root));
        expect(report.delta.routes['button'].rawBytes).toBe(
            Buffer.byteLength(right.resources['button.js']),
        );
    });

    it('skips route comparisons for missing previews or mismatched families', async () => {
        const fixture = await build();
        const result = await readBuild(fixture.root);
        expect(() =>
            compareBuilds(result, { ...result, previewEntryPoints: 0, routes: {} }),
        ).toThrow('no lazy previews');
        expect(() =>
            compareBuilds(result, { ...result, routes: { alert: result.routes['button'] } }),
        ).toThrow('Preview sets differ');
    });

    it('rejects dependency changes even when emitted files match', async () => {
        const left = await build();
        const right = await build();
        await writeFile(join(right.project, 'pnpm-lock.yaml'), 'lockfileVersion: "9.0"\nimporters:\n  .:\n    dependencies: {}\n');
        expect(await readFile(join(right.root, 'browser/main.js'), 'utf8')).toBe(
            left.resources['main.js'],
        );
        const [before, after] = await Promise.all([readBuild(left.root), readBuild(right.root)]);
        expect(() => compareBuilds(before, after)).toThrow('Lockfiles differ');
    });

    it('includes pnpm workspace settings in the build configuration', async () => {
        const left = await build();
        const right = await build();
        await writeFile(join(right.project, 'pnpm-workspace.yaml'), 'packages: []\nnodeLinker: hoisted\n');
        const [before, after] = await Promise.all([readBuild(left.root), readBuild(right.root)]);
        expect(() => compareBuilds(before, after)).toThrow('source files or build settings differ');
    });

    it('keeps UI primitive changes separate from the showcase loading boundary', async () => {
        const left = await build();
        const right = await build();
        await writeFile(join(right.project, 'packages/ui/button.ts'), 'export const button = 2;');
        const [before, after] = await Promise.all([readBuild(left.root), readBuild(right.root)]);
        expect(() => compareBuilds(before, after)).toThrow('source files or build settings differ');
    });
});
