import { afterEach, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { parse } from 'yaml';
import {
    assertDeclaredImports,
    assertInstalledPayload,
    assertRegistrySnapshot,
    assertRegistrySources,
    boundedMap,
    captureRegistrySnapshot,
    consumerDependencies,
    createConsumerWorkspace,
    dependencyFingerprint,
    installBuildHarness,
    parseOptions,
    pnpmBuildPolicy,
    publicRegistryEntrypoints,
    registryClosure,
    writePnpmWorkspace,
} from './verify-consumers.mjs';

/** @type {string[]} */
const temporaryDirectories = [];
/** @returns {string} */
function temporary() {
    const directory = mkdtempSync(join(tmpdir(), 'iex-consumer-tests-'));
    temporaryDirectories.push(directory);
    return directory;
}
/** @param {string} path @param {unknown} contents */
function json(path, contents) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(contents));
}

/**
 * Place a stale npm lockfile next to the authoritative pnpm lockfile. Resolve versions from pnpm
 * even when the old file remains. Use JSON as a YAML subset here. The shared resolver tests cover
 * YAML syntax.
 * @param {string} root Isolated workspace root.
 * @param {Record<string, {version: string}>} packages Exact fixture package versions.
 */
function writeLockedPackages(root, packages) {
    const dependencies = Object.fromEntries(
        Object.entries(packages).map(([path, entry]) => [
            path.replace(/^node_modules\//, ''),
            { specifier: entry.version, version: entry.version },
        ]),
    );
    json(join(root, 'pnpm-lock.yaml'), {
        lockfileVersion: '9.0',
        importers: { '.': { dependencies } },
    });
    json(join(root, 'package-lock.json'), {
        packages: Object.fromEntries(
            Object.keys(packages).map((path) => [path, { version: '0.0.1' }]),
        ),
    });
}
const dependencies = {
    dependencies: { '@angular/core': '22.2.2' },
    devDependencies: { typescript: '6.0.3' },
};
/** @param {string} name @param {string[]} registryDependencies @param {string[]} packages */
function item(name, registryDependencies = [], packages = []) {
    return {
        name,
        type: /** @type {const} */ ('registry:lib'),
        title: name,
        description: '',
        files: [],
        dependencies: packages,
        registryDependencies,
    };
}
const registry = {
    name: 'test-registry',
    homepage: 'https://example.test',
    version: '1',
    framework: /** @type {const} */ ('angular'),
    items: [
        item('widget', ['utility'], ['chrono-node']),
        item('utility', [], ['clsx']),
        item('unrelated', [], ['other-package']),
    ],
};

afterEach(() => {
    for (const directory of temporaryDirectories.splice(0))
        rmSync(directory, { recursive: true, force: true });
});

describe('Isolated production registry consumers', () => {
    it('allows pnpm 12 to extend workspace metadata while preserving release age and build policies', () => {
        const root = temporary();
        json(join(root, 'package.json'), {
            name: 'iex-consumer-workspace-writer',
            private: true,
            packageManager: 'pnpm@12.21.0',
        });
        const settings = {
            packages: [],
            minimumReleaseAge: 1440,
            overrides: { esbuild: '0.28.2' },
            allowBuilds: { 'esbuild@0.28.2': true },
        };
        writePnpmWorkspace(root, settings);
        const releaseAgeExclusions = ['@ui-sdk/core@0.1.0-beta.6'];
        const result = spawnSync(
            process.platform === 'win32' ? 'pnpm.exe' : 'pnpm',
            [
                'config', 'set', '--location=project', '--json',
                'minimumReleaseAgeExclude', JSON.stringify(releaseAgeExclusions),
            ],
            { cwd: root, encoding: 'utf8' },
        );

        expect(result.status, result.stderr).toBe(0);
        /** @type {unknown} */
        const saved = parse(readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8'));
        expect(saved).toEqual({
            ...settings,
            minimumReleaseAgeExclude: releaseAgeExclusions,
        });
    });

    it('pins the initial catalog revision and rejects changes during the matrix run', () => {
        const path = join(temporary(), 'registry.json');
        json(path, registry);
        const snapshot = captureRegistrySnapshot(path);
        expect(snapshot.registry.version).toBe('1');
        expect(() => assertRegistrySnapshot(path, snapshot.hash)).not.toThrow();
        json(path, { ...registry, version: '2' });
        expect(snapshot.registry.version).toBe('1');
        expect(() => assertRegistrySnapshot(path, snapshot.hash)).toThrow(
            'Registry changed during consumer verification',
        );
    });

    it('compares source bytes with the generated contentHash to detect stale payloads', () => {
        const root = temporary();
        writeFileSync(join(root, 'first.ts'), 'export const first = 1;');
        writeFileSync(join(root, 'second.ts'), 'export const second = 2;');
        const contentHash = createHash('sha256')
            .update('first.ts\0export const first = 1;\0second.ts\0export const second = 2;')
            .digest('hex');
        const catalog = {
            ...registry,
            items: [
                {
                    ...item('payload'),
                    files: [
                        {
                            path: 'first.ts',
                            target: 'utils/first.ts',
                            type: /** @type {const} */ ('registry:lib'),
                        },
                        {
                            path: 'second.ts',
                            target: 'utils/second.ts',
                            type: /** @type {const} */ ('registry:lib'),
                        },
                    ],
                    meta: { contentHash },
                },
            ],
        };
        expect(assertRegistrySources(root, catalog)).toEqual({ payload: contentHash });
        writeFileSync(join(root, 'second.ts'), 'export const second = 3;');
        expect(() => assertRegistrySources(root, catalog)).toThrow(
            'Registry source revision mismatch for payload',
        );
    });

    it('includes all three project layouts in the default full verification run', () => {
        expect(parseOptions([])).toMatchObject({
            items: undefined,
            layouts: ['single', 'aliases', 'multi'],
            packageManager: 'pnpm',
            concurrency: 2,
            keep: false,
        });
        expect(parseOptions(['--package-manager', 'pnpm']).packageManager).toBe('pnpm');
        expect(parseOptions(['--package-manager', 'npm']).packageManager).toBe('npm');
        expect(() => parseOptions(['--package-manager', 'yarn'])).toThrow('Package manager');
        expect(() => parseOptions(['--layouts', 'unknown'])).toThrow('Layouts');
        expect(() => parseOptions(['--concurrency', '0'])).toThrow('Concurrency');
        expect(() => parseOptions(['--items', ','])).toThrow('Select at least');
    });

    it('computes the item dependency closure and visits cycles only once', () => {
        expect(registryClosure(registry, 'widget').map((entry) => entry.name)).toEqual([
            'utility',
            'widget',
        ]);
        expect(() => registryClosure(registry, 'missing')).toThrow('Unknown registry');
        expect(
            registryClosure(
                { ...registry, items: [item('one', ['two']), item('two', ['one'])] },
                'one',
            ).map((entry) => entry.name),
        ).toEqual(['two', 'one']);
    });

    it('pins lockfile versions and excludes dependencies of neighboring items', () => {
        const root = temporary();
        const packages = Object.fromEntries(
            [
                '@angular/common',
                '@angular/core',
                '@angular/forms',
                '@angular/platform-browser',
                'rxjs',
                'tslib',
                '@angular/cdk',
                '@angular/localize',
                '@angular/build',
                '@angular/cli',
                '@angular/compiler',
                '@angular/compiler-cli',
                'typescript',
                'sass',
                'tailwindcss',
                '@tailwindcss/postcss',
                'postcss',
                'chrono-node',
                'clsx',
            ].map((name) => [`node_modules/${name}`, { version: '1.2.3' }]),
        );
        writeLockedPackages(root, packages);
        const resolved = consumerDependencies(root, registry, 'widget');
        expect(resolved.dependencies['clsx']).toBe('1.2.3');
        expect(resolved.dependencies['chrono-node']).toBe('1.2.3');
        // CDK needs Forms even without a direct import. Prevent npm from substituting a newer
        // Angular peer for the locked version.
        expect(resolved.dependencies['@angular/forms']).toBe('1.2.3');
        expect(resolved.dependencies['other-package']).toBeUndefined();
        expect(resolved.devDependencies['@angular/cli']).toBe('1.2.3');
        delete packages['node_modules/clsx'];
        writeLockedPackages(root, packages);
        expect(() => consumerDependencies(root, registry, 'widget')).toThrow(
            'Missing locked consumer dependency: clsx',
        );
    });

    it('separates npm caches whenever the exact dependency set changes', () => {
        const reordered = { dependencies: { b: '2', a: '1' }, devDependencies: {} };
        expect(dependencyFingerprint(reordered)).toBe(
            dependencyFingerprint({ dependencies: { a: '1', b: '2' }, devDependencies: {} }),
        );
        expect(dependencyFingerprint(dependencies)).not.toBe(
            dependencyFingerprint({
                ...dependencies,
                dependencies: { ...dependencies.dependencies, clsx: '2.1.1' },
            }),
        );
        expect(dependencyFingerprint(dependencies)).not.toBe(
            dependencyFingerprint({ ...dependencies, devDependencies: { typescript: '6.0.4' } }),
        );
        expect(dependencyFingerprint(dependencies, 'npm')).not.toBe(
            dependencyFingerprint(dependencies, 'pnpm'),
        );
    });

    it('allows pnpm to use only known native Angular tools from the verified lockfile', () => {
        const root = temporary();
        writeLockedPackages(root, {
            'node_modules/esbuild': { version: '0.28.2' },
            'node_modules/@parcel/watcher': { version: '2.6.0' },
            'node_modules/unexpected-script': { version: '1.0.0' },
        });
        expect(pnpmBuildPolicy(root, '11.25.0')).toEqual({
            packages: [],
            overrides: { '@parcel/watcher': '2.6.0', esbuild: '0.28.2' },
            allowBuilds: { '@parcel/watcher@2.6.0': true, 'esbuild@0.28.2': true },
        });
        expect(pnpmBuildPolicy(root, '10.30.0')).toEqual({
            packages: [],
            overrides: { '@parcel/watcher': '2.6.0', esbuild: '0.28.2' },
            onlyBuiltDependencies: ['@parcel/watcher', 'esbuild'],
        });
    });

    /**
     * Build script approval applies to a specific locked version. Without an override, a newer
     * transitive version can block the consumer before compilation, as happened with
     * msgpackr-extract 3.0.7 instead of 3.0.4.
     */
    it.each(['10.30.0', '11.25.0', '12.21.0'])(
        'prevents pnpm %s from upgrading approved native transitive dependencies',
        (managerVersion) => {
            const root = temporary();
            writeLockedPackages(root, {
                'node_modules/esbuild': { version: '0.28.2' },
                'node_modules/lmdb': { version: '3.5.6' },
                'node_modules/msgpackr-extract': { version: '3.0.4' },
                'node_modules/unexpected-script': { version: '1.0.0' },
            });

            expect(pnpmBuildPolicy(root, managerVersion).overrides).toEqual({
                esbuild: '0.28.2',
                lmdb: '3.5.6',
                'msgpackr-extract': '3.0.4',
            });
        },
    );

    it('checks native class fields in a new app and assignment semantics in existing layouts', () => {
        for (const layout of /** @type {const} */ (['single', 'aliases', 'multi'])) {
            const directory = temporary();
            createConsumerWorkspace(directory, layout, dependencies);
            const config = JSON.parse(readFileSync(join(directory, 'tsconfig.json'), 'utf8'));

            expect(config.compilerOptions.strict).toBe(true);
            expect(config.compilerOptions.target).toBe('ES2022');
            expect(config.compilerOptions.useDefineForClassFields).toBe(layout === 'single');
        }
    });

    it('uses a separate tsconfig and independent alias map for multi-app workspaces', () => {
        const directory = temporary();
        const workspace = createConsumerWorkspace(directory, 'multi', dependencies);
        const angular = JSON.parse(readFileSync(join(directory, 'angular.json'), 'utf8'));
        const tsconfig = JSON.parse(
            readFileSync(join(directory, 'projects/consumer/tsconfig.app.json'), 'utf8'),
        );
        expect(angular.projects.consumer.architect.build.options.tsConfig).toBe(
            'projects/consumer/tsconfig.app.json',
        );
        expect(angular.projects.sibling.sourceRoot).toBe('projects/sibling/src');
        expect(tsconfig.extends).toBe('../../tsconfig.json');
        expect(workspace.config.aliases).toMatchObject({
            components: 'design/widgets',
            core: 'foundation/runtime',
            utils: 'helpers/ui',
        });
        expect(workspace.untouched['projects/sibling/tsconfig.app.json']).toBeDefined();
    });

    it.each(/** @type {const} */ (['single', 'aliases', 'multi']))('checks production overrides for styles, polyfills, and tsconfig in %s', (layout) => {
        const directory = temporary();
        const { app } = createConsumerWorkspace(directory, layout, dependencies);
        const angular = JSON.parse(readFileSync(join(directory, 'angular.json'), 'utf8'));
        const production = angular.projects.consumer.architect.build.configurations.production;
        expect(production.styles).toEqual([
            { input: `${app.source}/styles.production.css`, inject: true, bundleName: 'consumer-brand' },
        ]);
        expect(production.polyfills).toEqual([]);
        expect(production.tsConfig).toBe(app.tsConfig.replace(/\.json$/, '.production.json'));
        const tsconfig = JSON.parse(readFileSync(join(directory, production.tsConfig), 'utf8'));
        expect(tsconfig.extends).toBe('./tsconfig.app.json');
        expect(tsconfig.compilerOptions).toEqual({
            types: [],
            paths: { '@production/*': ['./src/app/*'] },
        });
        expect(readFileSync(join(directory, app.source, 'styles.production.css'), 'utf8')).toContain('body');
    });

    it('checks the payload independently of the CLI lockfile and detects a missing license', () => {
        const directory = temporary();
        const sourceRoot = temporary();
        const { config } = createConsumerWorkspace(directory, 'aliases', dependencies);
        const source = 'packages/ui/widget/LICENSE.upstream.md';
        const delivered = 'design/widgets/widget/LICENSE.upstream.md';
        mkdirSync(dirname(join(sourceRoot, source)), { recursive: true });
        writeFileSync(join(sourceRoot, source), 'MIT License\n');
        const catalog = {
            ...registry,
            items: [
                {
                    ...item('payload'),
                    files: [
                        {
                            path: source,
                            target: 'components/widget/LICENSE.upstream.md',
                            type: /** @type {const} */ ('registry:file'),
                        },
                    ],
                },
            ],
        };
        /** @param {Record<string, { item: string, hash: string }>} files */
        const manifest = (files) => ({
            schemaVersion: 1,
            registry: catalog.name,
            version: catalog.version,
            revision: createHash('sha256').update(JSON.stringify(catalog)).digest('hex'),
            items: ['payload'],
            files,
        });
        json(join(directory, 'iex-ui.lock.json'), manifest({}));
        // An empty TypeScript harness would compile without the license. The independent file
        // check must catch the omission.
        expect(() =>
            assertInstalledPayload(sourceRoot, directory, config, catalog, ['payload']),
        ).toThrow('CLI omitted installed registry file');
        mkdirSync(dirname(join(directory, delivered)), { recursive: true });
        writeFileSync(join(directory, delivered), 'MIT License\n');
        const baseline = {
            item: 'payload',
            hash: createHash('sha256').update('MIT License\n').digest('hex'),
        };
        json(join(directory, 'iex-ui.lock.json'), manifest({ [delivered]: baseline }));
        expect(() =>
            assertInstalledPayload(sourceRoot, directory, config, catalog, ['payload']),
        ).not.toThrow();
        json(
            join(directory, 'iex-ui.lock.json'),
            manifest({ [delivered]: { ...baseline, hash: '0'.repeat(64) } }),
        );
        expect(() =>
            assertInstalledPayload(sourceRoot, directory, config, catalog, ['payload']),
        ).toThrow('baseline does not match');
        json(join(directory, 'iex-ui.lock.json'), {
            ...manifest({ [delivered]: baseline }),
            revision: '0'.repeat(64),
        });
        expect(() =>
            assertInstalledPayload(sourceRoot, directory, config, catalog, ['payload']),
        ).toThrow('verified registry revision');
        writeFileSync(join(directory, delivered), 'Changed License\n');
        json(
            join(directory, 'iex-ui.lock.json'),
            manifest({
                [delivered]: {
                    ...baseline,
                    hash: createHash('sha256').update('Changed License\n').digest('hex'),
                },
            }),
        );
        expect(() =>
            assertInstalledPayload(sourceRoot, directory, config, catalog, ['payload']),
        ).toThrow('changed non-TypeScript registry payload');
        writeFileSync(join(directory, delivered), 'MIT License\n');
        json(
            join(directory, 'iex-ui.lock.json'),
            manifest({ [delivered]: baseline, 'unexpected.txt': baseline }),
        );
        expect(() =>
            assertInstalledPayload(sourceRoot, directory, config, catalog, ['payload']),
        ).toThrow('unexpected registry file');
    });

    it('imports every installed TypeScript file in the production harness, including internal modules', () => {
        const directory = temporary();
        const { app } = createConsumerWorkspace(directory, 'aliases', dependencies);
        json(join(directory, 'iex-ui.lock.json'), {
            files: {
                'design/widgets/input/input.ts': {},
                'helpers/ui/index.ts': {},
                'theme/styles/index.scss': {},
                'design/widgets/input/types.d.ts': {},
            },
        });
        expect(installBuildHarness(directory, app, ['@ui/components/input', '@ui/utils'])).toEqual([
            'design/widgets/input/input.ts',
            'helpers/ui/index.ts',
        ]);
        const main = readFileSync(join(directory, 'src/main.ts'), 'utf8');
        expect(main).toContain('import * as installed0 from "../design/widgets/input/input"');
        expect(main).toContain('import * as installed2 from "@ui/components/input"');
        expect(main).toContain('import * as installed3 from "@ui/utils"');
        expect(main).toContain('__iexConsumer = [installed0, installed1, installed2, installed3]');
        expect(main).not.toContain('types.d');
    });

    it('exercises individual behavior modules and both form editor entry points', () => {
        const catalog = {
            ...registry,
            items: [
                {
                    ...item('behavior-errors'),
                    meta: { rootAlias: '@ui/core/behavior/errors' },
                    files: [
                        {
                            path: 'packages/ui/core/behavior/errors.ts',
                            target: 'core/behavior/errors.ts',
                            type: /** @type {const} */ ('registry:lib'),
                        },
                    ],
                },
                {
                    ...item('form-select-editor'),
                    meta: { rootAlias: '@ui/integrations/form-editors/select' },
                    files: ['index', 'lazy', 'internal'].map((name) => ({
                        path: 'packages/ui/integrations/form-editors/select/' + name + '.ts',
                        target: 'integrations/form-editors/select/' + name + '.ts',
                        type: /** @type {const} */ ('registry:lib'),
                    })),
                },
            ],
        };
        expect(
            publicRegistryEntrypoints(catalog, ['behavior-errors', 'form-select-editor']),
        ).toEqual([
            '@ui/core/behavior/errors',
            '@ui/integrations/form-editors/select',
            '@ui/integrations/form-editors/select/lazy',
        ]);
        expect(
            publicRegistryEntrypoints(
                catalog,
                ['behavior-errors', 'form-select-editor'],
                '@team/ui',
            ),
        ).toEqual([
            '@team/ui/core/behavior/errors',
            '@team/ui/integrations/form-editors/select',
            '@team/ui/integrations/form-editors/select/lazy',
        ]);
    });

    it('selects public primitive and foundation entry points with TypeScript indexes, skipping CSS and entries without a TypeScript index', () => {
        const catalog = {
            ...registry,
            items: [
                {
                    ...item('primitive'),
                    meta: { entrypoint: '@ui/components/input/input.directive' },
                },
                {
                    ...item('utils'),
                    meta: { rootAlias: '@ui/utils' },
                    files: [
                        {
                            path: 'packages/ui/utils/index.ts',
                            target: 'utils/index.ts',
                            type: /** @type {const} */ ('registry:lib'),
                        },
                    ],
                },
                {
                    ...item('styles'),
                    meta: { rootAlias: '@ui/styles' },
                    files: [
                        {
                            path: 'packages/ui/styles/index.scss',
                            target: 'styles/index.scss',
                            type: /** @type {const} */ ('registry:style'),
                        },
                    ],
                },
                { ...item('no-index'), meta: { rootAlias: '@ui/no-index' } },
            ],
        };
        expect(
            publicRegistryEntrypoints(catalog, ['primitive', 'utils', 'styles', 'no-index']),
        ).toEqual(['@ui/components/input/input.directive', '@ui/utils']);
    });

    it('detects direct imports even when npm hoists the package as a transitive dependency', () => {
        const directory = temporary();
        writeFileSync(
            join(directory, 'widget.ts'),
            `import type { Missing } from 'hidden-package/types';\nexport const load = () => import('hidden-package');`,
        );
        expect(() => assertDeclaredImports(directory, ['widget.ts'], dependencies, ts)).toThrow(
            'Undeclared consumer dependency hidden-package/types',
        );
        expect(() =>
            assertDeclaredImports(
                directory,
                ['widget.ts'],
                {
                    ...dependencies,
                    dependencies: { ...dependencies.dependencies, 'hidden-package': '1.0.0' },
                },
                ts,
            ),
        ).not.toThrow();
        writeFileSync(
            join(directory, 'widget.ts'),
            `// import 'fake-package';\nexport const value = 'fake-package';\nimport type { Ui } from '@ui/utils';`,
        );
        expect(() =>
            assertDeclaredImports(directory, ['widget.ts'], dependencies, ts),
        ).not.toThrow();
    });

    it.each([
        `export { value } from 'hidden-package';`,
        `export const load = () => import('hidden-package');`,
        `export type Value = import('hidden-package').Value;`,
        `const value = require('hidden-package');`,
    ])('checks module reference declarations in the AST for %s', (source) => {
        const directory = temporary();
        writeFileSync(join(directory, 'widget.ts'), source);
        expect(() => assertDeclaredImports(directory, ['widget.ts'], dependencies, ts)).toThrow(
            'Undeclared consumer dependency hidden-package',
        );
    });

    it('limits concurrency while preserving result order', async () => {
        let active = 0;
        let peak = 0;
        const output = await boundedMap([1, 2, 3, 4, 5], 2, async (value) => {
            active++;
            peak = Math.max(peak, active);
            await new Promise((resolvePromise) => setTimeout(resolvePromise, 5));
            active--;
            return value * 2;
        });
        expect(output).toEqual([2, 4, 6, 8, 10]);
        expect(peak).toBe(2);
    });
});
