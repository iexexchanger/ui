import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IexUiRegistry, IexUiRegistryItem } from '@iexexchanger/iex-ui-schema';
import type { CliContext } from './commands';
import { runCli, runCliAsync } from './index';
import { loadRegistry, registryContentHash } from './registry';
import { runRegistrySource } from './registry-sources';
import { requireJsonObject, requireNonEmptyString } from './json';

const root = resolve('.');
const origin = 'https://catalog.example.org/team/releases/1.2.3/';
const source = 'packages/ui/components/button/button.ts';
const content = 'export const label = "Кнопка";\n';
const options = { json: true, dryRun: false, force: false, template: 'angular-app' };
const revision = createHash('sha256').update(source).update('\0').update(content).digest('hex');
const registry = {
    name: 'team',
    version: '1.2.3',
    framework: 'angular',
    homepage: 'https://example.org',
    items: [
        {
            name: 'button',
            type: 'registry:ui',
            title: 'Button',
            description: 'Кнопка',
            dependencies: ['@angular/core'],
            registryDependencies: [],
            files: [{ path: source, target: 'components/button/button.ts', type: 'registry:ui' }],
            meta: { contentHash: revision },
        },
    ],
} satisfies IexUiRegistry;

/**
 * Serves only the configured responses. Fail unexpected requests without contacting a live server.
 * @param catalog Published registry contents.
 * @param code Button source used to verify the checksum.
 * @param angularRange Angular requirement from the publisher's manifest.
 * @param files Extra resources available to the mocked publisher, keyed by relative path.
 * @param peers Additional package requirements declared by the catalog under test.
 */
function mockSource(
    catalog: unknown = registry,
    code = content,
    angularRange = '^22.0.0',
    files: ReadonlyMap<string, string> = new Map(),
    peers: Readonly<Record<string, string>> = {},
): void {
    const responses = new Map([
        [origin + 'registry/registry.json', JSON.stringify(catalog)],
        [
            origin + 'package.json',
            JSON.stringify({
                name: 'team',
                version: '1.2.3',
                scripts: { build: 'ignored' },
                peerDependencies: { '@angular/core': angularRange, ...peers },
                devDependencies: {
                    typescript: '~6.0.3',
                    '@angular/cli': '^22.0.0',
                    unrelated: 'file:local',
                },
            }),
        ],
        [origin + source, code],
    ]);
    for (const [path, text] of files) responses.set(origin + path, text);
    vi.stubGlobal(
        'fetch',
        vi.fn(async (request: URL | string, init?: RequestInit): Promise<Response> => {
            expect(init?.redirect).toBe('error');
            expect(init?.credentials).toBe('omit');
            const body = responses.get(String(request));
            if (body === undefined) throw new Error('Unexpected request ' + String(request));
            return new Response(body);
        }),
    );
}

/**
 * Builds small installable families with a shared dependency and an unrelated item.
 * The source map lets each test decide which publisher requests should succeed.
 */
function catalogFixture(): { catalog: IexUiRegistry; files: Map<string, string> } {
    const files = new Map<string, string>();

    /**
     * Give each family its own install path so accidental downloads are observable.
     */
    function family(name: string, ...dependencies: string[]): IexUiRegistryItem {
        const target = 'components/' + name + '/index.ts';
        const path = 'packages/ui/' + target;
        const text = 'export const name = "' + name + '";\n';
        files.set(path, text);
        return {
            name,
            type: 'registry:ui',
            title: name,
            description: 'A standalone test family.',
            dependencies: [],
            registryDependencies: dependencies,
            files: [{ path, type: 'registry:ui', target }],
            meta: { contentHash: registryContentHash([{ path, content: text }]) },
        };
    }

    const items = [
        family('shared'),
        family('input', 'shared'),
        family('select', 'input'),
        family('dialog', 'shared'),
        family('unrelated'),
    ];
    return { catalog: { ...registry, items }, files };
}

describe('named CLI registry sources', () => {
    let context: CliContext;
    let output: string;
    beforeEach(() => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-source-'));
        const template = requireJsonObject(
            JSON.parse(
                readFileSync(join(root, 'templates/angular-app/iex-ui.config.json'), 'utf8'),
            ),
            'fixture',
        );
        writeFileSync(
            join(cwd, 'iex-ui.config.json'),
            JSON.stringify({
                ...template,
                registries: {
                    '@iex-ui': './registry/items/{name}.json',
                    '@team': origin + 'registry/items/{name}.json',
                },
            }),
        );
        output = '';
        context = {
            cwd,
            rootDir: root,
            stdout: (line): void => {
                output = line;
            },
            stderr: (line): never => {
                throw new Error(line);
            },
        };
        mockSource();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        rmSync(context.cwd, { recursive: true, force: true });
    });

    it('lists and checks the built-in catalog offline from a separate application', async () => {
        const local = loadRegistry(root).registry;
        const selector = '@iex-ui@' + local.version;
        expect(await runRegistrySource(context, ['list', selector], options)).toBe(0);
        const catalog = requireJsonObject(JSON.parse(output), 'registry list');
        expect(catalog).toMatchObject({
            namespace: '@iex-ui',
            name: local.name,
            version: local.version,
            revision: expect.stringMatching(/^[a-f0-9]{64}$/),
            files: expect.any(Number),
            names: expect.arrayContaining(['button', 'select']),
        });
        expect(await runRegistrySource(context, ['health', '@iex-ui'], options)).toBe(0);
        expect(JSON.parse(output)).toMatchObject({
            namespace: '@iex-ui',
            name: local.name,
            version: local.version,
            revision: catalog['revision'],
            files: catalog['files'],
            items: local.items.length,
            scope: 'checkout',
            checked: local.items.length,
            healthy: true,
            issues: [],
        });
        expect(fetch).not.toHaveBeenCalled();
        expect(existsSync(join(context.cwd, '.iex-ui'))).toBe(false);
    });

    it('rejects local version mismatches and never downloads a copy of the checkout', async () => {
        await expect(runRegistrySource(context, ['list', '@iex-ui@999.0.0'], options))
            .rejects.toThrow('Unexpected registry version');
        await expect(runRegistrySource(context, ['fetch', '@iex-ui'], options))
            .rejects.toThrow('local registry');
        expect(fetch).not.toHaveBeenCalled();
        expect(existsSync(join(context.cwd, '.iex-ui'))).toBe(false);
    });

    it('uses an explicit HTTPS override for named catalog requests', async () => {
        const config = join(context.cwd, 'iex-ui.config.json');
        const current = requireJsonObject(JSON.parse(readFileSync(config, 'utf8')), 'fixture');
        writeFileSync(config, JSON.stringify({
            ...current,
            registries: { '@iex-ui': origin + 'registry/items/{name}.json' },
        }));
        expect(await runRegistrySource(context, ['list', '@iex-ui'], options)).toBe(0);
        expect(JSON.parse(output)).toMatchObject({ namespace: '@iex-ui', name: 'team' });
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it.each(['list', 'health'])(
        'uses the selected manifest for %s without downloading source files',
        async (command) => {
            expect(await runRegistrySource(context, [command, '@team'], options)).toBe(0);
            expect(JSON.parse(output)).toMatchObject({
                namespace: '@team',
                name: 'team',
                version: '1.2.3',
            });
            expect(fetch).toHaveBeenCalledTimes(1);
            expect(existsSync(join(context.cwd, '.iex-ui'))).toBe(false);
        },
    );

    it('verifies bytes before writing and keeps a separate immutable snapshot', async () => {
        const args = ['fetch', '@team@1.2.3'];
        expect(await runRegistrySource(context, args, { ...options, dryRun: true })).toBe(0);
        expect(JSON.parse(output)).toMatchObject({ dryRun: true, files: 1, verifiedItems: 1 });
        expect(existsSync(join(context.cwd, '.iex-ui'))).toBe(false);
        expect(await runRegistrySource(context, args, options)).toBe(0);
        const report = requireJsonObject(JSON.parse(output), 'snapshot');
        const directory = requireNonEmptyString(report['directory'], 'directory');
        expect(directory).toMatch(/^\.iex-ui\/registries\/team\/1\.2\.3\/[a-f0-9]{64}$/);
        const path = join(context.cwd, directory);
        expect(loadRegistry(path).registry).toEqual(registry);
        expect(readFileSync(join(path, source), 'utf8')).toBe(content);
        const manifest = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8'));
        expect(manifest).not.toHaveProperty('scripts');
        expect(manifest).toHaveProperty('peerDependencies', { '@angular/core': '^22.0.0' });
        expect(existsSync(join(context.cwd, 'src'))).toBe(false);
        expect(existsSync(join(context.cwd, 'iex-ui.lock.json'))).toBe(false);
        expect(await runRegistrySource(context, args, options)).toBe(0);
        expect(JSON.parse(output)).toMatchObject({ changed: false });
        writeFileSync(join(path, source), 'local');
        await expect(runRegistrySource(context, args, options)).rejects.toThrow(/local|snapshot/i);
        expect(readFileSync(join(path, source), 'utf8')).toBe('local');
    });

    it('retains compiler compatibility checks for offline installs without copying unrelated tools', async () => {
        await runRegistrySource(context, ['fetch', '@team'], options);
        const report = requireJsonObject(JSON.parse(output), 'snapshot');
        const directory = requireNonEmptyString(report['directory'], 'directory');
        const pin = requireNonEmptyString(report['pin'], 'pin');
        const args = ['add', 'button', '--cwd', context.cwd, '--snapshot', directory, '--pin', pin];
        const errors: string[] = [];
        const packagePath = join(context.cwd, 'package.json');
        const original = JSON.stringify({ devDependencies: { typescript: '5.7.3' } });
        writeFileSync(packagePath, original);
        expect(
            runCli(args, root, {
                stdout: context.stdout,
                stderr: (message) => errors.push(message),
            }),
        ).toBe(1);
        expect(errors.join(' ')).toMatch(/incompatible dependency typescript/i);
        expect(readFileSync(packagePath, 'utf8')).toBe(original);
        expect(existsSync(join(context.cwd, 'src'))).toBe(false);
        const metadata = readFileSync(join(context.cwd, directory, 'package.json'), 'utf8');
        expect(metadata).not.toContain('unrelated');
        expect(metadata).toContain('@angular/cli');
    });

    it('installs a reviewed snapshot offline and checks all sources and dependency ranges', async () => {
        await runRegistrySource(context, ['fetch', '@team'], options);
        const report = requireJsonObject(JSON.parse(output), 'snapshot');
        const path = requireNonEmptyString(report['directory'], 'directory');
        const pin = requireNonEmptyString(report['pin'], 'pin');
        const args = ['add', 'button', '--cwd', context.cwd, '--snapshot', path, '--pin', pin];
        const errors: string[] = [];
        const io = {
            stdout: context.stdout,
            stderr: (value: string): void => {
                errors.push(value);
            },
        };
        const installed = join(context.cwd, 'src/ui/components/button/button.ts');
        writeFileSync(join(context.cwd, 'package.json'), '{}');
        const packagePath = join(context.cwd, path, 'package.json');
        const metadata = readFileSync(packagePath, 'utf8');
        const requests = vi.mocked(fetch).mock.calls.length;
        writeFileSync(packagePath, metadata.replace('^22.0.0', '^21.0.0'));
        expect(runCli(args, root, io)).toBe(1);
        expect(existsSync(installed)).toBe(false);
        writeFileSync(packagePath, metadata);
        rmSync(join(context.cwd, path, source));
        expect(runCli(args, root, io)).toBe(1);
        expect(existsSync(installed)).toBe(false);
        writeFileSync(join(context.cwd, path, source), 'changed');
        expect(runCli(args, root, io)).toBe(1);
        expect(existsSync(installed)).toBe(false);
        writeFileSync(join(context.cwd, path, source), content);
        expect(runCli([...args, '--dry-run'], root, io), errors.join(' ')).toBe(0);
        expect(existsSync(installed)).toBe(false);
        expect(runCli(args, root, io), errors.join(' ')).toBe(0);
        expect(readFileSync(installed, 'utf8')).toBe(content);
        expect(fetch).toHaveBeenCalledTimes(requests);
    });

    /**
     * Fetch a mirror with a single CDK component and bind the offline installation
     * to the downloaded snapshot. Extra ranges describe the publisher's constraints.
     */
    async function fetchCdkButton(peers: Record<string, string> = {}): Promise<string[]> {
        const items = registry.items.map((item): IexUiRegistryItem => ({
            ...item,
            dependencies: ['@angular/core', '@angular/cdk'],
        }));
        mockSource({ ...registry, items }, content, '^22.0.0', new Map(), {
            '@angular/cdk': '^22.2.2',
            ...peers,
        });
        await runRegistrySource(context, ['fetch', '@team'], options);
        const report = requireJsonObject(JSON.parse(output), 'snapshot');
        const directory = requireNonEmptyString(report['directory'], 'directory');
        const pin = requireNonEmptyString(report['pin'], 'pin');
        return ['add', 'button', '--cwd', context.cwd, '--snapshot', directory, '--pin', pin];
    }

    /**
     * A small mirror may declare just the packages its items import. CDK also needs
     * framework peers, which npm must resolve to the application's exact core version.
     */
    it('installs implicit CDK peers from a partial snapshot without moving existing declarations', async () => {
        const path = join(context.cwd, 'package.json');
        const original = {
            dependencies: { '@angular/core': '22.2.6' },
            devDependencies: { '@angular/common': '~22.2.6' },
        };
        writeFileSync(path, JSON.stringify(original));
        const args = await fetchCdkButton();
        expect(runCli([...args, '--dry-run'], root, context)).toBe(0);
        expect(readFileSync(path, 'utf8')).toBe(JSON.stringify(original));
        expect(runCli(args, root, context)).toBe(0);
        const installed = readFileSync(path, 'utf8');
        expect(JSON.parse(installed)).toEqual({
            dependencies: {
                ...original.dependencies,
                '@angular/cdk': '^22.2.2',
                '@angular/forms': '22.2.6',
                '@angular/platform-browser': '22.2.6',
            },
            devDependencies: original.devDependencies,
        });
        expect(runCli(args, root, context)).toBe(0);
        expect(readFileSync(path, 'utf8')).toBe(installed);
    });

    /**
     * The app's range can overlap the mirror's range while its exact core pin falls
     * outside that overlap. Installing Forms would then require two Angular versions.
     */
    it('rejects a mirror whose Forms requirement excludes the pinned core', async () => {
        const path = join(context.cwd, 'package.json');
        const original = JSON.stringify({
            dependencies: { '@angular/core': '22.2.6', '@angular/forms': '^22.2.6' },
        });
        writeFileSync(path, original);
        const args = await fetchCdkButton({ '@angular/forms': '^22.3.0' });
        expect(() => runCli(args, root, context)).toThrow(
            'Incompatible dependency @angular/forms: registry requires ^22.3.0, but the project pins @angular/core to 22.2.6.',
        );
        expect(readFileSync(path, 'utf8')).toBe(original);
        expect(existsSync(join(context.cwd, 'src/ui/components/button/button.ts'))).toBe(false);
    });

    it('fetches a file shared by two related items only once', async () => {
        const [button] = registry.items;
        mockSource({
            ...registry,
            items: [
                { ...button, name: 'button-primitive' },
                { ...button, registryDependencies: ['button-primitive'] },
            ],
        });
        expect(
            await runRegistrySource(context, ['fetch', '@team'], { ...options, dryRun: true }),
        ).toBe(0);
        expect(JSON.parse(output)).toMatchObject({ files: 1, verifiedItems: 2 });
        expect(fetch).toHaveBeenCalledTimes(3);
        expect(existsSync(join(context.cwd, '.iex-ui'))).toBe(false);
    });

    it('fetches only the dependency closure and installs it from a reviewed offline pin', async () => {
        const { catalog, files } = catalogFixture();
        files.delete('packages/ui/components/unrelated/index.ts');
        mockSource(catalog, content, '^22.0.0', files);
        const args = ['registry', 'fetch', '@team@1.2.3', 'dialog', 'select', 'dialog'];
        const flags = ['--cwd', context.cwd, '--json'];
        const errors: string[] = [];
        const io = {
            stdout: context.stdout,
            stderr: (message: string): void => {
                errors.push(message);
            },
        };
        const preview = await runCliAsync([...args, ...flags, '--dry-run'], root, io);
        expect(preview, errors.join(' ')).toBe(0);
        const planned = requireJsonObject(JSON.parse(output), 'fetch preview');
        expect(planned).toMatchObject({
            verifiedItems: 4,
            files: 4,
            cachedFiles: 0,
            downloadedFiles: 4,
            names: ['shared', 'input', 'select', 'dialog'],
        });
        expect(fetch).toHaveBeenCalledTimes(6);
        expect(existsSync(join(context.cwd, '.iex-ui'))).toBe(false);

        await runRegistrySource(context, ['fetch', '@team', 'select', 'dialog'], options);
        const report = requireJsonObject(JSON.parse(output), 'selected snapshot');
        const directory = requireNonEmptyString(report['directory'], 'directory');
        const pin = requireNonEmptyString(report['pin'], 'pin');
        expect(planned).toMatchObject({ directory, pin });
        const snapshot = loadRegistry(join(context.cwd, directory)).registry;
        expect(snapshot.items.map((item) => item.name)).toEqual(planned['names']);
        const requests = vi.mocked(fetch).mock.calls.length;
        writeFileSync(join(context.cwd, 'package.json'), '{}');
        const offline = ['--snapshot', directory, '--pin', pin, ...flags];
        expect(runCli(['add', 'select', ...offline], root, io), errors.join(' ')).toBe(0);
        expect(existsSync(join(context.cwd, 'src/ui/components/shared/index.ts'))).toBe(true);
        expect(runCli(['add', 'unrelated', ...offline], root, io)).toBe(1);
        expect(errors.join(' ')).toContain('unrelated');
        expect(fetch).toHaveBeenCalledTimes(requests);
    });

    it('reuses verified source bytes across selections without skipping fresh metadata', async () => {
        const { catalog, files } = catalogFixture();
        mockSource(catalog, content, '^22.0.0', files);
        const args = ['fetch', '@team', 'select'];
        await runRegistrySource(context, args, options);
        const first = requireJsonObject(JSON.parse(output), 'snapshot');
        expect(fetch).toHaveBeenCalledTimes(5);
        files.delete('packages/ui/components/shared/index.ts');
        mockSource(catalog, content, '^22.0.0', files);
        await runRegistrySource(context, ['fetch', '@team', 'dialog'], options);
        expect(JSON.parse(output)).toMatchObject({ cachedFiles: 1, downloadedFiles: 1 });
        expect(fetch).toHaveBeenCalledTimes(3);
        await runRegistrySource(context, args, options);
        expect(fetch).toHaveBeenCalledTimes(5);
        expect(JSON.parse(output)).toMatchObject({
            directory: first['directory'],
            changed: false,
            pin: first['pin'],
            cachedFiles: 3,
            downloadedFiles: 0,
        });
        await runRegistrySource(context, ['fetch', '@team'], options);
        const complete = requireJsonObject(JSON.parse(output), 'full snapshot');
        expect(complete).toMatchObject({ cachedFiles: 4, downloadedFiles: 1, verifiedItems: 5 });
        expect(complete['directory']).not.toBe(first['directory']);
        expect(complete['pin']).not.toBe(first['pin']);
        expect(first['sourceRevision']).toBe(complete['revision']);
    });

    it('protects unrelated baselines during a partial offline update', async () => {
        const { catalog, files } = catalogFixture();
        mockSource(catalog, content, '^22.0.0', files);
        writeFileSync(join(context.cwd, 'package.json'), '{}');
        const errors: string[] = [];
        const io = {
            stdout: context.stdout,
            stderr: (message: string): void => {
                errors.push(message);
            },
        };

        /**
         * Keep each snapshot directory and its pin paired across subsequent CLI calls.
         */
        async function fetchFlags(...names: string[]): Promise<string[]> {
            await runRegistrySource(context, ['fetch', '@team', ...names], options);
            const result = requireJsonObject(JSON.parse(output), 'snapshot');
            return [
                '--cwd',
                context.cwd,
                '--snapshot',
                requireNonEmptyString(result['directory'], 'directory'),
                '--pin',
                requireNonEmptyString(result['pin'], 'pin'),
            ];
        }

        const full = await fetchFlags();
        expect(runCli(['add', 'select', 'dialog', ...full], root, io)).toBe(0);
        const installed = join(context.cwd, 'iex-ui.lock.json');
        const original = readFileSync(installed, 'utf8');
        const subset = await fetchFlags('dialog');
        expect(runCli(['update', ...subset], root, io)).toBe(1);
        expect(errors.join(' ')).toMatch(/partial snapshot.*select/i);
        expect(runCli(['update', 'select', ...subset], root, io)).toBe(1);
        expect(readFileSync(installed, 'utf8')).toBe(original);
        expect(runCli(['update', 'dialog', ...subset], root, io)).toBe(0);
        expect(existsSync(join(context.cwd, 'src/ui/components/select/index.ts'))).toBe(true);
    });

    it('pins the full publisher revision even when only an omitted family changes', async () => {
        const { catalog, files } = catalogFixture();
        mockSource(catalog, content, '^22.0.0', files);
        const args = ['fetch', '@team', 'dialog'];
        await runRegistrySource(context, args, options);
        const first = requireJsonObject(JSON.parse(output), 'original snapshot');
        const items = catalog.items.filter((item) => item.name !== 'unrelated');
        mockSource({ ...catalog, items });
        await runRegistrySource(context, args, options);
        const second = requireJsonObject(JSON.parse(output), 'next snapshot');
        expect(second['sourceRevision']).not.toBe(first['sourceRevision']);
        expect(second['revision']).toBe(first['revision']);
        expect(second['pin']).not.toBe(first['pin']);
        expect(second['directory']).not.toBe(first['directory']);
        expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('downloads a changed family once and reuses its unchanged dependencies', async () => {
        const { catalog, files } = catalogFixture();
        mockSource(catalog, content, '^22.0.0', files);
        const args = ['fetch', '@team', 'select'];
        await runRegistrySource(context, args, options);
        const path = 'packages/ui/components/select/index.ts';
        const text = 'export const name = "updated";\n';
        const contentHash = registryContentHash([{ path, content: text }]);
        const items = catalog.items.map((item): IexUiRegistryItem => {
            if (item.name === 'select') return { ...item, meta: { contentHash } };
            return item;
        });
        mockSource({ ...catalog, items }, content, '^22.0.0', new Map([[path, text]]));
        await runRegistrySource(context, args, options);
        const result = requireJsonObject(JSON.parse(output), 'next snapshot');
        expect(result).toMatchObject({ cachedFiles: 2, downloadedFiles: 1 });
        expect(fetch).toHaveBeenCalledTimes(3);
        const directory = requireNonEmptyString(result['directory'], 'directory');
        expect(readFileSync(join(context.cwd, directory, path), 'utf8')).toBe(text);
    });

    it('includes built-in symbols when icons are disabled for a selected family', async () => {
        const config = join(context.cwd, 'iex-ui.config.json');
        const current = requireJsonObject(JSON.parse(readFileSync(config, 'utf8')), 'fixture');
        writeFileSync(config, JSON.stringify({ ...current, icons: 'none' }));
        const { catalog, files } = catalogFixture();
        const items = catalog.items.map((item): IexUiRegistryItem => {
            if (item.name === 'dialog') return { ...item, dependencies: ['@lucide/icons'] };
            if (item.name === 'unrelated') return { ...item, name: 'control-symbols' };
            return item;
        });
        mockSource({ ...catalog, items }, content, '^22.0.0', files, { '@lucide/icons': '1.90.0' });
        await runRegistrySource(context, ['fetch', '@team', 'dialog'], options);
        expect(JSON.parse(output)).toMatchObject({
            names: ['shared', 'dialog', 'control-symbols'],
            downloadedFiles: 3,
        });
    });

    it('checks each reused item against the new publisher checksum', async () => {
        const { catalog, files } = catalogFixture();
        mockSource(catalog, content, '^22.0.0', files);
        await runRegistrySource(context, ['fetch', '@team', 'shared'], options);
        const report = requireJsonObject(JSON.parse(output), 'snapshot');
        const directory = requireNonEmptyString(report['directory'], 'directory');
        const shared = join(context.cwd, directory, 'packages/ui/components/shared/index.ts');
        writeFileSync(shared, 'local edits');
        await runRegistrySource(context, ['fetch', '@team', 'dialog'], options);
        expect(JSON.parse(output)).toMatchObject({ cachedFiles: 0, downloadedFiles: 2 });
        expect(readFileSync(shared, 'utf8')).toBe('local edits');
        await expect(
            runRegistrySource(context, ['fetch', '@team', 'shared'], options),
        ).rejects.toThrow(/snapshot/i);
        rmSync(shared);
        symlinkSync(join(context.cwd, 'iex-ui.config.json'), shared);
        await expect(
            runRegistrySource(context, ['fetch', '@team', 'shared'], options),
        ).rejects.toThrow(/snapshot|symbolic/i);
    });

    it('rejects unknown items before downloading sources and rejects extra health arguments', async () => {
        await expect(
            runRegistrySource(context, ['fetch', '@team', 'missing'], options),
        ).rejects.toThrow(/unknown registry item.*missing/i);
        expect(fetch).toHaveBeenCalledTimes(1);
        await expect(
            runRegistrySource(context, ['health', '@team', 'button'], options),
        ).rejects.toThrow(/registry/i);
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(existsSync(join(context.cwd, '.iex-ui'))).toBe(false);
    });

    it('limits each response size before parsing JSON', async () => {
        mockSource('x'.repeat(4 * 1024 * 1024));
        await expect(runRegistrySource(context, ['list', '@team'], options)).rejects.toThrow(
            /4 MiB/,
        );
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('stops validation on a dependency cycle', async () => {
        mockSource({
            ...registry,
            items: registry.items.map((item) => ({ ...item, registryDependencies: ['button'] })),
        });
        await expect(runRegistrySource(context, ['health', '@team'], options)).rejects.toThrow(
            /cycle/i,
        );
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('aborts the entire snapshot write on a checksum mismatch', async () => {
        mockSource(registry, 'new content');
        await expect(runRegistrySource(context, ['fetch', '@team'], options)).rejects.toThrow(
            /hash/i,
        );
        expect(existsSync(join(context.cwd, '.iex-ui'))).toBe(false);
    });

    it('checks the pinned version before reading files', async () => {
        await expect(runRegistrySource(context, ['fetch', '@team@2.0.0'], options)).rejects.toThrow(
            /version/i,
        );
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('rejects an invalid peer range before reading snapshot sources', async () => {
        mockSource(registry, content, '22..0');
        await expect(runRegistrySource(context, ['fetch', '@team'], options)).rejects.toThrow(
            /@angular\/core/,
        );
        expect(fetch).toHaveBeenCalledTimes(2);
        expect(existsSync(join(context.cwd, '.iex-ui'))).toBe(false);
    });

    it.each(['01.2.3', '1.2.3-01', '1.2.3-rc..1', '1.2.3+build..7'])(
        'rejects an invalid %s version in both the request and catalog response',
        async (version) => {
            mockSource({ ...registry, version });
            await expect(
                runRegistrySource(context, ['list', '@team@' + version], options),
            ).rejects.toThrow(/version/i);
            expect(fetch).not.toHaveBeenCalled();
            await expect(runRegistrySource(context, ['health', '@team'], options)).rejects.toThrow(
                /version/i,
            );
            expect(fetch).toHaveBeenCalledTimes(1);
        },
    );

    it('compares full versions including build metadata and prerelease identifiers', async () => {
        const version = '1.2.3-rc.1+build.007';
        mockSource({ ...registry, version });
        await expect(
            runRegistrySource(context, ['list', '@team@' + version], options),
        ).resolves.toBe(0);
        await expect(
            runRegistrySource(context, ['list', '@team@1.2.3-rc.1+build.008'], options),
        ).rejects.toThrow(/version/i);
    });

    it('rejects an unknown source without contacting the server', async () => {
        await expect(runRegistrySource(context, ['list', '@none'], options)).rejects.toThrow(
            /@none/,
        );
        expect(fetch).not.toHaveBeenCalled();
    });

    it('checks the dependency graph and writes nothing when a dependency is missing', async () => {
        mockSource({
            ...registry,
            items: registry.items.map((item) => ({ ...item, registryDependencies: ['utils'] })),
        });
        await expect(runRegistrySource(context, ['fetch', '@team'], options)).rejects.toThrow(
            /utils/,
        );
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(existsSync(join(context.cwd, '.iex-ui'))).toBe(false);
    });

    it('reads files only within packages/ui', async () => {
        mockSource({
            ...registry,
            items: registry.items.map((item) => ({
                ...item,
                files: item.files.map((file) => ({ ...file, path: 'outside/file.ts' })),
            })),
        });
        await expect(runRegistrySource(context, ['fetch', '@team'], options)).rejects.toThrow(
            /packages\/ui/,
        );
        expect(fetch).toHaveBeenCalledTimes(1);
    });
});
