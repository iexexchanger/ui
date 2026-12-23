import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IexUiRegistry } from '@iexexchanger/iex-ui-schema';
import type { CliContext } from './commands';
import { runCli } from './index';
import { loadRegistry } from './registry';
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
 */
function mockSource(catalog: unknown = registry, code = content, angularRange = '^22.0.0'): void {
    const responses = new Map([
        [origin + 'registry/registry.json', JSON.stringify(catalog)],
        [
            origin + 'package.json',
            JSON.stringify({
                name: 'team',
                version: '1.2.3',
                scripts: { build: 'ignored' },
                peerDependencies: { '@angular/core': angularRange },
                devDependencies: {
                    typescript: '~6.0.3',
                    '@angular/cli': '^22.0.0',
                    unrelated: 'file:local',
                },
            }),
        ],
        [origin + source, code],
    ]);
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
