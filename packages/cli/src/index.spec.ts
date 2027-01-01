import { createHash } from 'node:crypto';
import {
    existsSync,
    mkdirSync,
    mkdtempSync as createTemporaryDirectory,
    readFileSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { runCli, runCliAsync } from './index';
import * as fileSystem from './fs';
import { readJsonFile } from './fs';
import { readInstallManifest } from './installation';
import { requireJsonObject } from './json';
import {
    asIexUiRegistry,
    type IexUiRegistry,
    type IexUiRegistryItem,
} from '@iexexchanger/iex-ui-schema';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const temporaryDirectories: string[] = [];

/** Each test cleans up its own fixture and symlinks. */
function mkdtempSync(prefix: string): string {
    const directory = createTemporaryDirectory(prefix);
    temporaryDirectories.push(directory);
    return directory;
}

afterEach(() => {
    for (const directory of temporaryDirectories.splice(0).reverse()) {
        rmSync(directory, { recursive: true, force: true });
    }
});

function createOutputCollector(): {
    readonly lines: string[];
    readonly write: (message: string) => void;
} {
    const lines: string[] = [];

    return {
        lines,
        write: (message: string) => {
            lines.push(message);
        },
    };
}

function runCliWithCapturedOutput(
    argv: readonly string[],
    currentRootDir = rootDir,
): {
    readonly code: number;
    readonly stdout: readonly string[];
    readonly stderr: readonly string[];
} {
    const stdout = createOutputCollector();
    const stderr = createOutputCollector();
    // Supply output streams explicitly to keep diagnostics isolated across tests.
    const code = runCli(argv, currentRootDir, { stdout: stdout.write, stderr: stderr.write });
    return { code, stdout: stdout.lines, stderr: stderr.lines };
}

function writeJson(path: string, value: unknown): void {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

/**
 * Recreates the published registry layout outside the working directory.
 * @param item Entry used to test installation or project diagnostics.
 * @returns Temporary library root, removed after the test.
 */
function createRegistryRoot(item: Record<string, unknown>): string {
    const registryRoot = mkdtempSync(join(tmpdir(), 'iex-ui-registry-'));
    const registry = {
        name: '@iexexchanger/iex-ui',
        homepage: 'https://github.com/iexexchanger/ui',
        version: '0.1.0',
        framework: 'angular',
        items: [item],
    };

    writeJson(join(registryRoot, 'registry/registry.json'), registry);
    writeJson(join(registryRoot, 'registry/index.json'), [item]);
    writeJson(join(registryRoot, 'registry/items', `${String(item['name'])}.json`), item);
    writeJson(join(registryRoot, 'package.json'), {
        name: '@iexexchanger/iex-ui',
        private: true,
        peerDependencies: {
            '@angular/core': '^22.0.3',
        },
    });

    return registryRoot;
}

function writeClientConfig(
    cwd: string,
    aliases: Partial<Record<'ui' | 'components' | 'core' | 'utils' | 'styles', string>> = {},
): void {
    writeJson(join(cwd, 'iex-ui.config.json'), {
        style: 'iex-default',
        framework: 'angular',
        typescript: true,
        tailwind: {
            css: 'src/tailwind.scss',
            cssVariables: true,
        },
        aliases: {
            ui: 'src/ui',
            components: 'src/ui/components',
            core: 'src/ui/core',
            utils: 'src/ui/utils',
            styles: 'src/ui/styles',
            ...aliases,
        },
        registries: {
            '@iex-ui': './registry/items/{name}.json',
        },
    });

    writeJson(join(cwd, 'package.json'), {
        name: 'cli-test-client',
        private: true,
        dependencies: {},
    });
}

describe('iEX UI CLI', () => {
    it.each(['--help', '-h'])('shows help for init %s without changing the project', (option) => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-help-'));
        const result = runCliWithCapturedOutput(['init', option, '--cwd', cwd]);

        expect(result.code, result.stderr.join('\n')).toBe(0);
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(false);
        expect(result.stdout.join('\n')).toContain('Usage:');
    });

    it.each(['--version', '-v'])('reports the catalog version alone for %s', (flag) => {
        const registry = readJsonFile(join(rootDir, 'registry/registry.json'));
        const version = requireJsonObject(registry, 'registry')['version'];
        expect(runCliWithCapturedOutput([flag])).toEqual({
            code: 0,
            stdout: [version],
            stderr: [],
        });
    });

    it.each(['--version', '-v'])('rejects init %s without changing the project', (flag) => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-version-'));
        const result = runCliWithCapturedOutput(['init', '--cwd', cwd, flag]);
        expect(result.code).toBe(1);
        expect(result.stderr.join('\n')).toContain(flag);
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(false);
    });

    it('lists the checkout commands and standalone version flags in help', () => {
        const result = runCliWithCapturedOutput(['--help']);
        expect(result.code).toBe(0);
        const usage = result.stdout.join('\n').split('Examples:')[0] ?? '';
        expect(usage).toContain('iex-ui registry connect <registry-url-pattern>');
        const commands = [...usage.matchAll(/^  iex-ui ([\w|-]+)/gm)].flatMap(
            (match) => match[1]?.split('|') ?? [],
        );
        expect([...new Set(commands)].sort()).toEqual([
            '--version',
            '-v',
            'add',
            'analyze',
            'blocks',
            'check-compatibility',
            'codemod',
            'compare',
            'diff',
            'doctor',
            'duplicates',
            'explain',
            'impact',
            'info',
            'init',
            'inventory',
            'list',
            'mcp',
            'migrate',
            'outdated',
            'pack',
            'recipe',
            'registry',
            'release',
            'rollback',
            'search',
            'size',
            'skill',
            'status',
            'theme',
            'update',
            'validate',
            'view',
            'view-file',
        ]);
    });

    it.each(['angular-app', 'angular-workspace'])(
        'uses the local @iex-ui registry in %s and preserves existing sources on repeat init',
        (template) => {
            const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-template-'));
            const args = ['init', '--template', template, '--cwd', cwd];
            const path = join(cwd, 'iex-ui.config.json');

            const dry = runCliWithCapturedOutput([...args, '--dry-run']);
            expect(dry.code, dry.stderr.join('\n')).toBe(0);
            expect(existsSync(path)).toBe(false);
            const init = runCliWithCapturedOutput(args);
            expect(init.code, init.stderr.join('\n')).toBe(0);
            expect(readJsonFile(path)).toMatchObject({
                registries: {
                    '@iex-ui': './registry/items/{name}.json',
                },
            });

            const config = requireJsonObject(readJsonFile(path), 'fixture');
            writeJson(path, {
                ...config,
                registries: { '@iex-ui': 'https://example.org/registry/items/{name}.json' },
            });
            const existing = readFileSync(path, 'utf8');
            const preview = runCliWithCapturedOutput([...args, '--dry-run']);
            expect(preview.code, preview.stderr.join('\n')).toBe(0);
            expect(readFileSync(path, 'utf8')).toBe(existing);
            const repeat = runCliWithCapturedOutput(args);
            expect(repeat.code, repeat.stderr.join('\n')).toBe(0);
            expect(readJsonFile(path)).toMatchObject({
                registries: { '@iex-ui': 'https://example.org/registry/items/{name}.json' },
            });
        },
    );

    it('tracks a qualified item and its short name as one installation across updates', () => {
        const { cwd, registryRoot, source, target } = installationFixture();
        const args = ['--cwd', cwd];
        const add = runCliWithCapturedOutput(['add', '@iex-ui/demo', 'demo', ...args], registryRoot);
        expect(add.code, add.stderr.join('\n')).toBe(0);
        expect(readJsonFile(join(cwd, 'iex-ui.lock.json'))).toMatchObject({ items: ['demo'] });
        expect(readFileSync(target, 'utf8')).toBe('export const version = 1;\n');

        writeFileSync(source, 'export const version = 2;\n');
        const status = runCliWithCapturedOutput(['status', 'demo', '--json', ...args], registryRoot);
        expect(status.code).toBe(0);
        expect(runCliWithCapturedOutput(['status', '@iex-ui/demo', '--json', ...args], registryRoot))
            .toEqual(status);
        const update = runCliWithCapturedOutput(['update', '@iex-ui/demo', ...args], registryRoot);
        expect(update.code, update.stderr.join('\n')).toBe(0);
        expect(readFileSync(target, 'utf8')).toBe('export const version = 2;\n');
    });

    it.each([
        ['view', 'button'],
        ['view-file', 'button', 'packages/ui/components/button/button.component.ts'],
        ['search', 'button'],
        ['explain', 'button'],
        ['blocks', 'view', 'search-toolbar'],
    ])('accepts the local namespace in %s %s', (...args) => {
        const plain = runCliWithCapturedOutput(args);
        expect(plain.code, plain.stderr.join('\n')).toBe(0);
        expect(plain.stdout.length).toBeGreaterThan(0);
        const qualified = [...args];
        const itemIndex = args[0] === 'blocks' ? 2 : 1;
        qualified[itemIndex] = '@iex-ui/' + args[itemIndex];
        expect(runCliWithCapturedOutput(qualified)).toEqual(plain);
    });

    it('never treats an item from a different namespace as a local item', () => {
        const { cwd, registryRoot, target } = installationFixture();
        const result = runCliWithCapturedOutput(['add', '@team/demo', '--cwd', cwd], registryRoot);
        expect(result.code).toBe(1);
        expect(result.stderr.join('\n')).toContain('@team/demo');
        expect(existsSync(target)).toBe(false);
        expect(existsSync(join(cwd, 'iex-ui.lock.json'))).toBe(false);
    });

    /** Use a separate minimal registry to simulate an upstream update. */
    function installationFixture(): {
        cwd: string;
        registryRoot: string;
        source: string;
        target: string;
    } {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-lifecycle-'));
        writeClientConfig(cwd);
        const sourceRelative = 'packages/ui/components/demo/demo.ts';
        const registryRoot = createRegistryRoot({
            name: 'demo',
            type: 'registry:ui',
            title: 'Demo',
            description: 'Lifecycle fixture',
            files: [
                { path: sourceRelative, target: 'components/demo/demo.ts', type: 'registry:ui' },
            ],
            dependencies: [],
            registryDependencies: [],
        });
        const source = join(registryRoot, sourceRelative);
        mkdirSync(dirname(source), { recursive: true });
        writeFileSync(source, 'export const version = 1;\n');
        return { cwd, registryRoot, source, target: join(cwd, 'src/ui/components/demo/demo.ts') };
    }

    /**
     * Keep the catalog and application separate. Two files with different line endings exercise
     * path ordering and byte preservation.
     */
    function healthFixture(cyclic = false): { cwd: string; registryRoot: string; source: string } {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-health-'));
        writeClientConfig(cwd);
        const files = ['first.ts', 'second.ts'].map((name) => ({
            path: 'packages/ui/components/demo/' + name,
            target: 'components/demo/' + name,
            type: 'registry:ui',
        }));
        const first = 'export const first = 1;\r\n';
        const second = 'export const second = "Второй";\n';
        const contentHash = createHash('sha256')
            .update('packages/ui/components/demo/first.ts\0' + first)
            .update('\0packages/ui/components/demo/second.ts\0' + second)
            .digest('hex');
        const registryRoot = createRegistryRoot({
            name: 'demo',
            type: 'registry:ui',
            title: 'Demo',
            description: 'Health fixture',
            files,
            dependencies: [],
            registryDependencies: cyclic ? ['demo'] : [],
            meta: { contentHash },
        });
        const folder = join(registryRoot, 'packages/ui/components/demo');
        mkdirSync(folder, { recursive: true });
        const source = join(folder, 'second.ts');
        writeFileSync(join(folder, 'first.ts'), first);
        writeFileSync(source, second);
        return { cwd, registryRoot, source };
    }

    it('rejects a cyclic installation before writing files or a lockfile', () => {
        const { cwd, registryRoot } = healthFixture(true);
        const result = runCliWithCapturedOutput(['add', '@iex-ui/demo', '--cwd', cwd], registryRoot);
        expect(result.code, result.stderr.join(' ')).toBe(1);
        expect(result.stderr.join(' ')).toContain('cycle: demo → demo');
        expect(existsSync(join(cwd, 'src/ui'))).toBe(false);
        expect(existsSync(join(cwd, 'iex-ui.lock.json'))).toBe(false);
    });

    it('uses one catalog revision for the dependency graph and source checks', () => {
        const { cwd, registryRoot } = healthFixture();
        const manifest = realpathSync(join(registryRoot, 'registry/registry.json'));
        const read = vi.spyOn(fileSystem, 'readJsonFile');
        try {
            const result = runCliWithCapturedOutput(['registry', 'health', '--cwd', cwd], registryRoot);
            expect(result.code, result.stderr.join(' ')).toBe(0);
            expect(read.mock.calls.filter(([path]) => path === manifest)).toHaveLength(1);
        } finally {
            read.mockRestore();
        }
    });

    it('registry health rejects cycles even when the catalog files agree', () => {
        const { cwd, registryRoot } = healthFixture(true);
        const result = runCliWithCapturedOutput(['registry', 'health', '--cwd', cwd, '--json'], registryRoot);
        expect(result.code, result.stderr.join(' ')).toBe(1);
        expect(JSON.parse(result.stdout.join(''))).toMatchObject({
            healthy: false, cycles: [['demo', 'demo']],
        });
    });

    it('registry health checks contentHash against the original sources with an external --cwd', async () => {
        const { cwd, registryRoot, source } = healthFixture();
        const args = ['registry', 'health', '--cwd', cwd, '--json'];
        const valid = runCliWithCapturedOutput(args, registryRoot);
        expect(valid.code, valid.stderr.join(' ')).toBe(0);
        expect(JSON.parse(valid.stdout.join(''))).toMatchObject({ healthy: true, cycles: [], issues: [] });
        writeFileSync(source, 'export const second = "Изменено";\n');
        const stdout = createOutputCollector();
        const stderr = createOutputCollector();
        const code = await runCliAsync(args, registryRoot, { stdout: stdout.write, stderr: stderr.write });
        expect(code, stderr.lines.join(' ')).toBe(1);
        expect(JSON.parse(stdout.lines.join(''))).toMatchObject({
            healthy: false,
            issues: [{ scope: 'integrity', message: expect.stringMatching(/contentHash.*demo/) }],
        });
    });

    it.each(['list', 'health', 'fetch'])('synchronous registry %s never substitutes a local source for a named one', (action) => {
        const { cwd, registryRoot } = healthFixture();
        const result = runCliWithCapturedOutput(['registry', action, '@team@1.2.3', '--cwd', cwd], registryRoot);
        expect(result.code).toBe(1);
        expect(result.stdout).toEqual([]);
        expect(result.stderr.join(' ')).toContain('runCliAsync');
    });

    it('outdated --json excludes unchanged files while status --json retains the full list', () => {
        const { cwd, registryRoot, source } = healthFixture();
        const add = runCliWithCapturedOutput(['add', 'demo', '--cwd', cwd], registryRoot);
        expect(add.code, add.stderr.join(' ')).toBe(0);
        const flags = ['--cwd', cwd, '--json'];
        const clean = runCliWithCapturedOutput(['outdated', ...flags], registryRoot);
        expect(clean.code, clean.stderr.join(' ')).toBe(0);
        expect(JSON.parse(clean.stdout.join(''))).toEqual([]);
        writeFileSync(source, 'export const second = 2;\n');
        const changes = runCliWithCapturedOutput(['outdated', ...flags], registryRoot);
        const status = runCliWithCapturedOutput(['status', ...flags], registryRoot);
        const changed = { path: 'src/ui/components/demo/second.ts', action: 'update' };
        expect(JSON.parse(changes.stdout.join(''))).toEqual([changed]);
        expect(JSON.parse(status.stdout.join(''))).toEqual([
            { path: 'src/ui/components/demo/first.ts', action: 'unchanged' },
            changed,
        ]);
    });

    it('validate detects stale item content even when index names match', () => {
        const { cwd, registryRoot } = installationFixture();
        const item = requireJsonObject(readJsonFile(join(registryRoot, 'registry/items/demo.json')), 'demo');
        writeJson(join(registryRoot, 'registry/index.json'), [{ ...item, description: 'Old metadata' }]);

        const result = runCliWithCapturedOutput(['validate', '--cwd', cwd], registryRoot);
        expect(result.code).toBe(1);
        expect(result.stderr.join('\n')).toContain('registry/index.json');
    });

    it('repeated add is idempotent and update preserves local files when upstream is unchanged', () => {
        const fixture = installationFixture();
        expect(
            runCliWithCapturedOutput(['add', 'demo', '--cwd', fixture.cwd], fixture.registryRoot)
                .code,
        ).toBe(0);
        expect(
            runCliWithCapturedOutput(['add', 'demo', '--cwd', fixture.cwd], fixture.registryRoot)
                .code,
        ).toBe(0);
        writeFileSync(fixture.target, 'export const version = 100;\n');
        expect(
            runCliWithCapturedOutput(['update', '--cwd', fixture.cwd], fixture.registryRoot).code,
        ).toBe(0);
        expect(readFileSync(fixture.target, 'utf8')).toContain('100');
        const status = runCliWithCapturedOutput(
            ['status', '--cwd', fixture.cwd, '--json'],
            fixture.registryRoot,
        );
        expect(status.code).toBe(0);
        expect(JSON.parse(status.stdout.join('\n'))).toContainEqual({
            path: 'src/ui/components/demo/demo.ts',
            action: 'preserve-local',
        });
    });

    it('update applies an upstream change only to an unmodified baseline', () => {
        const fixture = installationFixture();
        expect(
            runCliWithCapturedOutput(['add', 'demo', '--cwd', fixture.cwd], fixture.registryRoot)
                .code,
        ).toBe(0);
        writeFileSync(fixture.source, 'export const version = 2;\n');
        expect(
            runCliWithCapturedOutput(['update', '--cwd', fixture.cwd], fixture.registryRoot).code,
        ).toBe(0);
        expect(readFileSync(fixture.target, 'utf8')).toContain('= 2');
        writeFileSync(fixture.source, 'export const version = 3;\n');
        writeFileSync(fixture.target, 'export const version = 200;\n');
        const baseline = readFileSync(join(fixture.cwd, 'iex-ui.lock.json'), 'utf8');
        const update = runCliWithCapturedOutput(
            ['update', '--cwd', fixture.cwd],
            fixture.registryRoot,
        );
        expect(update.code).toBe(1);
        expect(readFileSync(fixture.target, 'utf8')).toContain('200');
        expect(readFileSync(join(fixture.cwd, 'iex-ui.lock.json'), 'utf8')).toBe(baseline);
        const diff = runCliWithCapturedOutput(['diff', '--cwd', fixture.cwd], fixture.registryRoot);
        expect(diff.stdout.join('\n')).toContain('-export const version = 200;');
        expect(diff.stdout.join('\n')).toContain('+export const version = 3;');
    });

    it('migrate accepts only matching sources from an older installation', () => {
        const fixture = installationFixture();
        mkdirSync(dirname(fixture.target), { recursive: true });
        writeFileSync(fixture.target, readFileSync(fixture.source));
        expect(
            runCliWithCapturedOutput(
                ['migrate', 'demo', '--cwd', fixture.cwd],
                fixture.registryRoot,
            ).code,
        ).toBe(0);
        expect(existsSync(join(fixture.cwd, 'iex-ui.lock.json'))).toBe(true);
    });

    it('migrate leaves missing files and package.json untouched and rejects --force', () => {
        const fixture = installationFixture();
        const packagePath = join(fixture.cwd, 'package.json');
        const original = readFileSync(packagePath, 'utf8');
        const missing = runCliWithCapturedOutput(
            ['migrate', 'demo', '--cwd', fixture.cwd],
            fixture.registryRoot,
        );
        expect(missing.code).toBe(1);
        expect(missing.stderr.join('\n')).toContain(
            'every selected source file to exist and match',
        );
        expect(existsSync(fixture.target)).toBe(false);
        expect(existsSync(join(fixture.cwd, 'iex-ui.lock.json'))).toBe(false);

        mkdirSync(dirname(fixture.target), { recursive: true });
        writeFileSync(fixture.target, 'export const custom = true;\n');
        const forced = runCliWithCapturedOutput(
            ['migrate', 'demo', '--force', '--cwd', fixture.cwd],
            fixture.registryRoot,
        );
        expect(forced.code).toBe(1);
        expect(forced.stderr.join('\n')).toContain('--force is unsupported');
        expect(readFileSync(fixture.target, 'utf8')).toBe('export const custom = true;\n');
        expect(readFileSync(packagePath, 'utf8')).toBe(original);
    });

    it('migrate writes only the baseline and preserves existing sources and dependencies', () => {
        const fixture = installationFixture();
        mkdirSync(dirname(fixture.target), { recursive: true });
        writeFileSync(fixture.target, readFileSync(fixture.source));
        const registryPath = join(fixture.registryRoot, 'registry/registry.json');
        const registry = JSON.parse(readFileSync(registryPath, 'utf8')) as IexUiRegistry;
        writeJson(registryPath, {
            ...registry,
            items: registry.items.map((item) => ({ ...item, dependencies: ['@angular/core'] })),
        });
        const packagePath = join(fixture.cwd, 'package.json');
        const original = readFileSync(packagePath, 'utf8');
        const result = runCliWithCapturedOutput(
            ['migrate', 'demo', '--cwd', fixture.cwd],
            fixture.registryRoot,
        );
        expect(result.code).toBe(0);
        expect(readFileSync(packagePath, 'utf8')).toBe(original);
        expect(readFileSync(fixture.target).equals(readFileSync(fixture.source))).toBe(true);
        expect(existsSync(join(fixture.cwd, 'iex-ui.lock.json'))).toBe(true);
        expect(result.stdout.join('\n')).not.toContain('add dependency');
    });

    it.each(['unchanged', 'modified', 'missing'] as const)(
        'status reports a file removed upstream with local state %s and update preserves it',
        (localState) => {
            const fixture = installationFixture();
            expect(
                runCliWithCapturedOutput(
                    ['add', 'demo', '--cwd', fixture.cwd],
                    fixture.registryRoot,
                ).code,
            ).toBe(0);
            if (localState === 'modified') {
                writeFileSync(fixture.target, 'export const local = true;\n');
            } else if (localState === 'missing') {
                rmSync(fixture.target);
            }
            const registryPath = join(fixture.registryRoot, 'registry/registry.json');
            const registry = JSON.parse(readFileSync(registryPath, 'utf8')) as IexUiRegistry;
            writeJson(registryPath, {
                ...registry,
                items: registry.items.map((item) => ({ ...item, files: [] })),
            });
            const status = runCliWithCapturedOutput(
                ['status', '--json', '--cwd', fixture.cwd],
                fixture.registryRoot,
            );
            expect(status.code).toBe(0);
            expect(JSON.parse(status.stdout.join('\n'))).toEqual([
                {
                    path: 'src/ui/components/demo/demo.ts',
                    action: 'removed-upstream',
                    localState,
                },
            ]);
            const diff = runCliWithCapturedOutput(
                ['diff', '--cwd', fixture.cwd],
                fixture.registryRoot,
            );
            expect(diff.stdout.join('\n')).not.toContain('Installed files match');
            const before = localState === 'missing' ? null : readFileSync(fixture.target, 'utf8');
            for (const flags of [['--dry-run'], []]) {
                const update = runCliWithCapturedOutput(
                    ['update', '--cwd', fixture.cwd, ...flags],
                    fixture.registryRoot,
                );
                expect(update.code).toBe(0);
                const warning = update.stdout.some((line) => line.includes('TypeScript can still compile'));
                expect(warning).toBe(localState !== 'missing');
            }
            expect(existsSync(fixture.target)).toBe(localState !== 'missing');
            if (before !== null) {
                expect(readFileSync(fixture.target, 'utf8')).toBe(before);
            }
        },
    );

    it('status, diff, and update report and preserve files from an item removed upstream', () => {
        const fixture = installationFixture();
        expect(
            runCliWithCapturedOutput(['add', 'demo', '--cwd', fixture.cwd], fixture.registryRoot)
                .code,
        ).toBe(0);
        const registryPath = join(fixture.registryRoot, 'registry/registry.json');
        const registry = JSON.parse(readFileSync(registryPath, 'utf8')) as IexUiRegistry;
        writeJson(registryPath, { ...registry, items: [] });
        const status = runCliWithCapturedOutput(
            ['status', '--json', '--cwd', fixture.cwd],
            fixture.registryRoot,
        );
        expect(status.code).toBe(0);
        expect(JSON.parse(status.stdout.join('\n'))).toEqual([
            {
                path: 'src/ui/components/demo/demo.ts',
                action: 'removed-upstream',
                localState: 'unchanged',
            },
        ]);
        const diff = runCliWithCapturedOutput(
            ['diff', 'demo', '--cwd', fixture.cwd],
            fixture.registryRoot,
        );
        expect(diff.code).toBe(0);
        expect(diff.stdout.join('\n')).toContain('-export const version = 1;');
        const before = readFileSync(fixture.target, 'utf8');
        expect(
            runCliWithCapturedOutput(['update', '--cwd', fixture.cwd], fixture.registryRoot).code,
        ).toBe(0);
        expect(readFileSync(fixture.target, 'utf8')).toBe(before);
        expect(
            runCliWithCapturedOutput(['status', 'typo', '--cwd', fixture.cwd], fixture.registryRoot)
                .code,
        ).toBe(1);
        expect(
            runCliWithCapturedOutput(['add', 'demo', '--cwd', fixture.cwd], fixture.registryRoot)
                .code,
        ).toBe(1);
    });

    /**
     * Install two items that publish the same file. The initial order assigns ownership to Demo,
     * so updating Shared alone must distinguish a real transfer from a different traversal order.
     */
    function sharedInstallationFixture(): ReturnType<typeof installationFixture> & {
        registryPath: string;
        registry: IexUiRegistry;
        item: IexUiRegistryItem;
        run: (...args: string[]) => readonly string[];
    } {
        const fixture = installationFixture();
        const registryPath = join(fixture.registryRoot, 'registry/registry.json');
        const registry = asIexUiRegistry(readJsonFile(registryPath));
        const item = registry.items[0];
        if (!item) {
            throw new Error('Missing lifecycle fixture item.');
        }
        writeJson(registryPath, { ...registry, items: [item, { ...item, name: 'shared' }] });

        /**
         * Keep every step in the same consumer and surface failures before checking its files.
         */
        function run(...args: string[]): readonly string[] {
            const result = runCliWithCapturedOutput(
                [...args, '--cwd', fixture.cwd],
                fixture.registryRoot,
            );
            expect(result.code, result.stderr.join('\n')).toBe(0);
            return result.stdout;
        }

        run('add', 'demo', 'shared');
        return { ...fixture, registryPath, registry, item, run };
    }

    it('preserves the previous rollback and inventory when a shared file is unchanged', () => {
        const { cwd, run, source, target } = sharedInstallationFixture();
        writeFileSync(
            join(cwd, 'src/app.ts'),
            "import { version } from './ui/components/demo/demo';",
        );
        writeFileSync(source, 'export const version = 2;\n');
        run('update', 'demo', '--backup');
        const lock = join(cwd, 'iex-ui.lock.json');
        const journal = join(cwd, '.iex-ui/rollback.json');
        const manifest = readFileSync(lock, 'utf8');
        const backup = readFileSync(journal, 'utf8');
        const inventory = run('inventory', '--json');
        expect(run('diff', 'shared')).toEqual(['Installed files match the registry.']);
        expect(run('update', 'shared', '--dry-run')).toEqual([
            'unchanged src/ui/components/demo/demo.ts (shared)',
        ]);
        run('update', 'shared', '--backup');
        expect(readFileSync(journal, 'utf8')).toBe(backup);
        run('add', 'shared');
        run('migrate', 'shared');
        expect(readFileSync(lock, 'utf8')).toBe(manifest);
        expect(run('inventory', '--json')).toEqual(inventory);
        run('rollback', '--apply');
        expect(readFileSync(target, 'utf8')).toBe('export const version = 1;\n');
    });

    it.each(['removed', 'moved'])(
        'transfers the baseline when the original shared target is %s',
        (change) => {
            const { cwd, registryPath, registry, item, run } = sharedInstallationFixture();
            const moved = {
                ...item,
                registryDependencies: ['shared'],
                files: item.files.map((file) => ({ ...file, target: 'components/demo/new.ts' })),
            };
            const shared = { ...item, name: 'shared' };
            writeJson(registryPath, {
                ...registry,
                items: change === 'removed' ? [shared] : [moved, shared],
            });
            run('update', 'shared');
            const files = readInstallManifest(cwd)?.files;
            expect(files?.['src/ui/components/demo/demo.ts']?.item).toBe('shared');
        },
    );

    it('keeps a shared file when another installed item still requires it', () => {
        const fixture = sharedInstallationFixture();
        const { registryPath, registry, item } = fixture;
        writeJson(registryPath, {
            ...registry,
            items: [
                { ...item, files: [] },
                { ...item, name: 'shared' },
            ],
        });
        // An unrelated entry can have its own errors. Status should inspect only the selected
        // component's targets and imports.
        writeFileSync(fixture.source, 'export { missing } from "./unrelated-missing";\n');
        const status = runCliWithCapturedOutput(
            ['status', 'demo', '--json', '--cwd', fixture.cwd],
            fixture.registryRoot,
        );
        expect(status.code).toBe(0);
        expect(JSON.parse(status.stdout.join('\n'))).toEqual([]);
    });

    it('rewrites imports when utils and components live in separate locations', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-custom-imports-'));
        writeClientConfig(cwd, { components: 'features/ui', utils: 'shared/ui-utils' });
        const result = runCliWithCapturedOutput(['add', 'button', '--cwd', cwd]);
        expect(result.stderr).toEqual([]);
        expect(result.code).toBe(0);
        expect(readFileSync(join(cwd, 'features/ui/button/button.variants.ts'), 'utf8')).toContain(
            '../../../shared/ui-utils',
        );
    });

    it('keeps relative imports into a hidden component subdirectory', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-hidden-utils-'));
        writeClientConfig(cwd, { utils: 'src/ui/components/button/.helpers' });

        const installation = runCliWithCapturedOutput(['add', 'button', '--cwd', cwd]);
        expect(installation.code, installation.stderr.join('\n')).toBe(0);
        const variants = readFileSync(join(cwd, 'src/ui/components/button/button.variants.ts'), 'utf8');
        // Button imports cn directly. The module specifier must stay valid even when utils lives
        // in a hidden directory.
        expect(variants).toContain('from "./.helpers/cn"');
        expect(existsSync(join(cwd, 'src/ui/components/button/.helpers/cn.ts'))).toBe(true);
    });

    it('keeps the utils index reference when installed in a hidden subdirectory', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-hidden-index-'));
        writeClientConfig(cwd, { utils: 'src/ui/components/switch/.helpers' });
        const result = runCliWithCapturedOutput(['add', 'switch', '--cwd', cwd]);
        expect(result.code, result.stderr.join('\n')).toBe(0);
        const installed = readFileSync(join(cwd, 'src/ui/components/switch/switch.component.ts'), 'utf8');
        expect(installed).toContain('from "./.helpers"');
        expect(existsSync(join(cwd, 'src/ui/components/switch/.helpers/index.ts'))).toBe(true);
    });

    it('resolves @ui imports through a symlinked library checkout', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-linked-registry-'));
        writeClientConfig(cwd);
        const checkout = join(cwd, 'registry-link');
        symlinkSync(rootDir, checkout, 'dir');

        const result = runCliWithCapturedOutput(['add', 'segmented-control', '--cwd', cwd], checkout);
        expect(result.code, result.stderr.join('\n')).toBe(0);
        const controlPath = join(cwd, 'src/ui/components/segmented-control/segmented-control.component.ts');
        const control = readFileSync(controlPath, 'utf8');
        expect(control).toContain('from "../button"');
    });

    it('installs Accordion with Lucide icons and the local icon component', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-icons-'));
        writeClientConfig(cwd, { utils: 'shared/helpers' });
        const result = runCliWithCapturedOutput(['add', 'accordion', '--cwd', cwd]);
        expect(result.code, result.stderr.join('\n')).toBe(0);

        const repository = requireJsonObject(readJsonFile(join(rootDir, 'package.json')), 'repository');
        const peers = requireJsonObject(repository['peerDependencies'], 'peerDependencies');
        expect(peers['@lucide/icons']).toEqual(expect.any(String));
        expect(readJsonFile(join(cwd, 'package.json'))).toMatchObject({
            dependencies: { '@lucide/icons': peers['@lucide/icons'] },
        });
        const directory = join(cwd, 'src/ui/components/accordion');
        const icons = readFileSync(join(directory, 'accordion.icons.ts'), 'utf8');
        expect(icons).toContain('@lucide/icons');
        expect(icons).toContain('ChevronDown');
        const trigger = readFileSync(join(directory, 'accordion-trigger.component.ts'), 'utf8');
        expect(trigger).toContain('UiIconComponent');
        expect(trigger).toContain('<ui-icon');
        expect(trigger).toContain('from "../../../../shared/helpers/icon.component"');
        expect(trigger).toContain('from "../../../../shared/helpers/icon"');
        expect(existsSync(join(cwd, 'shared/helpers/icon.component.ts'))).toBe(true);
        expect(existsSync(join(cwd, 'shared/helpers/icon.ts'))).toBe(true);
    });

    it('installs UI SDK with utilities independently of components and core layers', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-sdk-'));
        writeClientConfig(cwd, { utils: 'shared/helpers' });
        const result = runCliWithCapturedOutput(['add', 'ui-sdk', '--cwd', cwd]);
        expect(result.code, result.stderr.join('\n')).toBe(0);
        expect(existsSync(join(cwd, 'src/ui/core'))).toBe(false);
        expect(existsSync(join(cwd, 'src/ui/components'))).toBe(false);
        expect(existsSync(join(cwd, 'shared/helpers/typeahead.ts'))).toBe(true);
        const integration = join(cwd, 'src/ui/integrations/ui-sdk');
        const typeahead = readFileSync(join(integration, 'typeahead.ts'), 'utf8');
        expect(typeahead).toContain('from "../../../../shared/helpers/typeahead"');
        expect(readFileSync(join(integration, 'text.ts'), 'utf8')).toContain('@ui-sdk/core/text-match');
        expect(readJsonFile(join(cwd, 'package.json'))).toMatchObject({
            dependencies: { '@ui-sdk/core': '0.1.0-beta.6' },
        });
    });

    it('installs an optional engine and rewrites imports across separate alias directories', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-engine-imports-'));
        writeClientConfig(cwd, {
            ui: 'vendor/ui',
            components: 'features/controls',
            core: 'shared/core',
            utils: 'shared/helpers',
        });
        const engine = {
            name: 'ui-sdk',
            type: 'registry:lib',
            title: 'UI SDK',
            description: 'Необязательный движок.',
            dependencies: ['@ui-sdk/core'],
            registryDependencies: ['utils'],
            files: [{
                path: 'packages/ui/integrations/ui-sdk/index.ts',
                type: 'registry:lib',
                target: 'integrations/ui-sdk/index.ts',
            }],
        };
        const items = [
            engine,
            {
                ...engine,
                name: 'viewport',
                dependencies: [],
                registryDependencies: [],
                files: [{ path: 'packages/ui/core/viewport/index.ts', type: 'registry:lib', target: 'core/viewport/index.ts' }],
            },
            {
                ...engine,
                name: 'utils',
                dependencies: [],
                registryDependencies: [],
                files: [{ path: 'packages/ui/utils/index.ts', type: 'registry:lib', target: 'utils/index.ts' }],
            },
            {
                ...engine,
                name: 'engine-consumer',
                dependencies: [],
                registryDependencies: ['ui-sdk', 'viewport'],
                files: [{
                    path: 'packages/ui/components/engine-consumer/index.ts',
                    type: 'registry:ui',
                    target: 'components/engine-consumer/index.ts',
                }],
            },
        ];
        const registryRoot = realpathSync(createRegistryRoot(engine));
        writeJson(join(registryRoot, 'package.json'), {
            name: '@iexexchanger/iex-ui',
            peerDependencies: { '@ui-sdk/core': '0.1.0-beta.6' },
        });
        writeJson(join(registryRoot, 'registry/registry.json'), {
            name: '@iexexchanger/iex-ui',
            homepage: 'https://github.com/iexexchanger/ui',
            version: '0.1.0',
            framework: 'angular',
            items,
        });
        for (const item of items) {
            for (const file of item.files) {
                mkdirSync(dirname(join(registryRoot, file.path)), { recursive: true });
            }
        }
        writeFileSync(join(registryRoot, 'packages/ui/core/viewport/index.ts'), 'export const viewport = true;');
        writeFileSync(join(registryRoot, 'packages/ui/utils/index.ts'), 'export const utility = true;');
        writeFileSync(join(registryRoot, 'packages/ui/integrations/ui-sdk/index.ts'), [
            `export { utility } from '../../utils';`,
            `export const lazyUtility = () => require('@ui/utils');`,
            `export const external = () => require('@ui-sdk/core/text-match');`,
            `export { matchRanges } from '@ui-sdk/core/text-match';`,
        ].join('\n'));
        writeFileSync(join(registryRoot, 'packages/ui/components/engine-consumer/index.ts'), [
            `export { matchRanges } from '@ui/integrations/ui-sdk';`,
            `export { viewport } from '@ui/core/viewport';`,
        ].join('\n'));

        const installation = runCliWithCapturedOutput(['add', 'ui-sdk', '--cwd', cwd], registryRoot);
        expect(installation.stderr).toEqual([]);
        expect(installation.code).toBe(0);
        expect(existsSync(join(cwd, 'features/controls'))).toBe(false);
        const installedEngine = readFileSync(join(cwd, 'vendor/ui/integrations/ui-sdk/index.ts'), 'utf8');
        expect(existsSync(join(cwd, 'shared/core'))).toBe(false);
        expect(installedEngine).toContain('from "../../../../shared/helpers"');
        expect(installedEngine).toContain('require("../../../../shared/helpers")');
        expect(installedEngine).toContain("require('@ui-sdk/core/text-match')");
        expect(installedEngine).toContain("from '@ui-sdk/core/text-match'");
        expect(JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'))).toMatchObject({
            dependencies: { '@ui-sdk/core': '0.1.0-beta.6' },
        });

        const consumerInstallation = runCliWithCapturedOutput(['add', 'engine-consumer', '--cwd', cwd], registryRoot);
        expect(consumerInstallation.stderr).toEqual([]);
        expect(consumerInstallation.code).toBe(0);
        const consumer = readFileSync(join(cwd, 'features/controls/engine-consumer/index.ts'), 'utf8');
        expect(consumer).toContain('from "../../../vendor/ui/integrations/ui-sdk"');
        expect(consumer).toContain('from "../../../shared/core/viewport"');
    });

    it('allows alias directories starting with two dots while preventing paths outside cwd', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-dot-prefix-'));
        writeClientConfig(cwd, { components: '..widgets', utils: '..helpers' });
        const result = runCliWithCapturedOutput(['add', 'button', '--cwd', cwd]);
        expect(result.code, result.stderr.join('\n')).toBe(0);
        expect(existsSync(join(cwd, '..widgets/button/button.component.ts'))).toBe(true);
        expect(existsSync(join(cwd, '..helpers/index.ts'))).toBe(true);
        expect(readFileSync(join(cwd, '..widgets/button/button.variants.ts'), 'utf8')).toContain(
            '../../..helpers',
        );
    });

    it('rejects incompatible Angular versions before copying files', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-version-conflict-'));
        writeClientConfig(cwd);
        writeJson(join(cwd, 'package.json'), { dependencies: { '@angular/core': '^20.0.0' } });
        const result = runCliWithCapturedOutput(['add', 'button', '--cwd', cwd]);
        expect(result.code).toBe(1);
        expect(result.stderr.join('\n')).toContain('Incompatible dependency @angular/core');
        expect(existsSync(join(cwd, 'src/ui/components/button/button.component.ts'))).toBe(false);
    });

    it('leaves an invalid range for a missing dependency out of the project', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-invalid-peer-'));
        writeClientConfig(cwd);
        const before = readFileSync(join(cwd, 'package.json'));
        const registryRoot = createRegistryRoot({
            name: 'demo',
            type: 'registry:ui',
            title: 'Demo',
            description: 'Invalid peer range',
            files: [],
            dependencies: ['adapter'],
            registryDependencies: [],
        });
        writeJson(join(registryRoot, 'package.json'), { peerDependencies: { adapter: '4..1' } });
        const result = runCliWithCapturedOutput(['add', 'demo', '--cwd', cwd], registryRoot);
        expect(result.code).toBe(1);
        expect(result.stderr.join('\n')).toContain('adapter');
        expect(readFileSync(join(cwd, 'package.json'))).toEqual(before);
        expect(existsSync(join(cwd, 'iex-ui.lock.json'))).toBe(false);
    });

    it('prints registry info', () => {
        const result = runCliWithCapturedOutput(['info', '--json']);

        expect(result.code).toBe(0);
        expect(result.stderr).toEqual([]);
        expect(JSON.parse(result.stdout.join('\n'))).toMatchObject({
            name: '@iexexchanger/iex-ui',
            framework: 'angular',
        });
    });

    it('validate checks items individually even when a combined installation masks a missing import', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-isolated-imports-'));
        writeClientConfig(cwd);
        const consumer = {
            name: 'consumer',
            type: 'registry:ui',
            title: 'Consumer',
            description: 'Independent import closure',
            dependencies: [],
            registryDependencies: [],
            files: [
                {
                    path: 'packages/ui/components/demo/consumer.ts',
                    type: 'registry:ui',
                    target: 'components/demo/consumer.ts',
                },
            ],
        };
        const provider = {
            ...consumer,
            name: 'provider',
            files: [
                {
                    path: 'packages/ui/components/demo/helper.ts',
                    type: 'registry:ui',
                    target: 'components/demo/helper.ts',
                },
            ],
        };
        const registryRoot = createRegistryRoot(consumer);
        const registryPath = join(registryRoot, 'registry/registry.json');
        const registry = JSON.parse(readFileSync(registryPath, 'utf8')) as IexUiRegistry;
        writeJson(registryPath, { ...registry, items: [consumer, provider] });
        writeJson(join(registryRoot, 'registry/index.json'), [consumer, provider]);
        writeJson(join(registryRoot, 'registry/items/provider.json'), provider);
        const sourceRoot = join(registryRoot, 'packages/ui/components/demo');
        mkdirSync(sourceRoot, { recursive: true });
        writeFileSync(join(sourceRoot, 'consumer.ts'), 'export { helper } from "./helper";\n');
        writeFileSync(join(sourceRoot, 'helper.ts'), 'export const helper = true;\n');
        expect(
            runCliWithCapturedOutput(
                ['add', 'consumer', 'provider', '--cwd', cwd, '--dry-run'],
                registryRoot,
            ).code,
        ).toBe(0);
        const validation = runCliWithCapturedOutput(['validate', '--cwd', cwd], registryRoot);
        expect(validation.code).toBe(1);
        expect(validation.stderr.join('\n')).toContain(
            'consumer: Unresolved registry import ./helper',
        );
    });

    it('creates config and adds button in dry-run mode without writing files', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));
        const configResult = runCliWithCapturedOutput(['init', '--cwd', cwd]);

        writeJson(join(cwd, 'package.json'), {
            name: 'cli-test-client',
            private: true,
            dependencies: {},
        });

        const addResult = runCliWithCapturedOutput(['add', 'button', '--cwd', cwd, '--dry-run']);

        expect(configResult.code).toBe(0);
        expect(addResult.code).toBe(0);
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(true);
        expect(existsSync(join(cwd, 'src/ui/components/button/button.component.ts'))).toBe(false);
    });

    it('adds a component with dependencies when forced', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));

        expect(runCliWithCapturedOutput(['init', '--cwd', cwd]).code).toBe(0);
        writeJson(join(cwd, 'package.json'), {
            name: 'cli-test-client',
            private: true,
            dependencies: {},
        });
        expect(runCliWithCapturedOutput(['add', 'button', '--cwd', cwd, '--force']).code).toBe(0);

        const buttonPath = join(cwd, 'src/ui/components/button/button.component.ts');
        const cnPath = join(cwd, 'src/ui/utils/cn.ts');

        expect(readFileSync(buttonPath, 'utf8')).toContain('UiButtonComponent');
        expect(readFileSync(cnPath, 'utf8')).toContain('export function cn');
    });

    it('rejects registry source symlinks that escape the registry root', () => {
        const item = {
            name: 'unsafe-source-symlink',
            type: 'registry:ui',
            title: 'Unsafe source symlink',
            description: 'Unsafe source symlink.',
            files: [
                {
                    path: 'packages/ui/components/unsafe/source.ts',
                    type: 'registry:ui',
                    target: 'components/unsafe/source.ts',
                },
            ],
            dependencies: [],
            registryDependencies: [],
        };
        const registryRoot = createRegistryRoot(item);
        const outsideDir = mkdtempSync(join(tmpdir(), 'iex-ui-outside-'));
        const outsideFile = join(outsideDir, 'secret.ts');
        const sourceLink = join(registryRoot, 'packages/ui/components/unsafe/source.ts');

        writeFileSync(outsideFile, 'outside secret');
        mkdirSync(dirname(sourceLink), { recursive: true });
        symlinkSync(outsideFile, sourceLink);

        const result = runCliWithCapturedOutput(
            ['view-file', item.name, item.files[0].path],
            registryRoot,
        );

        expect(result.code).toBe(1);
        expect(result.stdout).toEqual([]);
        expect(result.stderr.join('\n')).toContain('Unsafe real path outside registry root');
    });

    it('rejects target directory symlinks that escape the client project', () => {
        const item = {
            name: 'unsafe-target-symlink',
            type: 'registry:ui',
            title: 'Unsafe target symlink',
            description: 'Unsafe target symlink.',
            files: [
                {
                    path: 'packages/ui/components/unsafe/source.ts',
                    type: 'registry:ui',
                    target: 'components/unsafe/source.ts',
                },
            ],
            dependencies: [],
            registryDependencies: [],
        };
        const registryRoot = createRegistryRoot(item);
        const sourcePath = join(registryRoot, item.files[0].path);
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));
        const outsideDir = mkdtempSync(join(tmpdir(), 'iex-ui-outside-'));

        mkdirSync(dirname(sourcePath), { recursive: true });
        writeFileSync(sourcePath, 'safe source');
        writeClientConfig(cwd);
        mkdirSync(join(cwd, 'src/ui'), { recursive: true });
        symlinkSync(outsideDir, join(cwd, 'src/ui/components'));

        const result = runCliWithCapturedOutput(
            ['add', item.name, '--cwd', cwd, '--force'],
            registryRoot,
        );

        expect(result.code).toBe(1);
        expect(result.stderr.join('\n')).toContain('Unsafe real path outside cwd');
        expect(existsSync(join(outsideDir, 'unsafe/source.ts'))).toBe(false);
    });

    it('rejects an existing target file symlink that points outside the client project', () => {
        const item = {
            name: 'unsafe-target-file-symlink',
            type: 'registry:ui',
            title: 'Unsafe target file symlink',
            description: 'Unsafe target file symlink.',
            files: [
                {
                    path: 'packages/ui/components/unsafe/source.ts',
                    type: 'registry:ui',
                    target: 'components/unsafe/source.ts',
                },
            ],
            dependencies: [],
            registryDependencies: [],
        };
        const registryRoot = createRegistryRoot(item);
        const sourcePath = join(registryRoot, item.files[0].path);
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));
        const outsideDir = mkdtempSync(join(tmpdir(), 'iex-ui-outside-'));
        const outsideFile = join(outsideDir, 'protected.ts');
        const targetLink = join(cwd, 'src/ui/components/unsafe/source.ts');

        mkdirSync(dirname(sourcePath), { recursive: true });
        writeFileSync(sourcePath, 'safe source');
        writeFileSync(outsideFile, 'outside original');
        writeClientConfig(cwd);
        mkdirSync(dirname(targetLink), { recursive: true });
        symlinkSync(outsideFile, targetLink);

        const result = runCliWithCapturedOutput(
            ['add', item.name, '--cwd', cwd, '--force'],
            registryRoot,
        );

        expect(result.code).toBe(1);
        expect(result.stderr.join('\n')).toContain('Unsafe real path outside cwd');
        expect(readFileSync(outsideFile, 'utf8')).toBe('outside original');
    });

    it('allows source and target symlinks that remain inside their project roots', () => {
        const item = {
            name: 'safe-symlinks',
            type: 'registry:ui',
            title: 'Safe symlinks',
            description: 'Safe in-project symlinks.',
            files: [
                {
                    path: 'packages/ui/components/safe/source.ts',
                    type: 'registry:ui',
                    target: 'components/safe/source.ts',
                },
            ],
            dependencies: [],
            registryDependencies: [],
        };
        const registryRoot = createRegistryRoot(item);
        const actualSource = join(registryRoot, 'packages/ui/internal/source.ts');
        const sourceLink = join(registryRoot, item.files[0].path);
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));
        const actualComponentsDir = join(cwd, 'generated/components');

        mkdirSync(dirname(actualSource), { recursive: true });
        mkdirSync(dirname(sourceLink), { recursive: true });
        writeFileSync(actualSource, 'safe source');
        symlinkSync(actualSource, sourceLink);
        writeClientConfig(cwd);
        mkdirSync(actualComponentsDir, { recursive: true });
        mkdirSync(join(cwd, 'src/ui'), { recursive: true });
        symlinkSync(actualComponentsDir, join(cwd, 'src/ui/components'));

        const result = runCliWithCapturedOutput(
            ['add', item.name, '--cwd', cwd, '--force'],
            registryRoot,
        );

        expect(result.code).toBe(0);
        expect(readFileSync(join(actualComponentsDir, 'safe/source.ts'), 'utf8')).toBe(
            'safe source',
        );
    });

    it('preflights every source and leaves no partial files when one is missing', () => {
        const item = {
            name: 'atomic',
            type: 'registry:ui',
            title: 'Atomic',
            description: 'Atomic add.',
            files: [
                {
                    path: 'packages/ui/components/atomic/first.ts',
                    type: 'registry:ui',
                    target: 'components/atomic/first.ts',
                },
                {
                    path: 'packages/ui/components/atomic/missing.ts',
                    type: 'registry:ui',
                    target: 'components/atomic/missing.ts',
                },
            ],
            dependencies: ['@angular/core'],
            registryDependencies: [],
        };
        const registryRoot = createRegistryRoot(item);
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));
        const firstSource = join(registryRoot, item.files[0].path);

        mkdirSync(dirname(firstSource), { recursive: true });
        writeFileSync(firstSource, 'first');
        writeClientConfig(cwd);
        const packageJsonBefore = readFileSync(join(cwd, 'package.json'), 'utf8');

        const result = runCliWithCapturedOutput(
            ['add', item.name, '--cwd', cwd, '--force'],
            registryRoot,
        );

        expect(result.code).toBe(1);
        expect(existsSync(join(cwd, 'src/ui/components/atomic/first.ts'))).toBe(false);
        expect(readFileSync(join(cwd, 'package.json'), 'utf8')).toBe(packageJsonBefore);
    });

    it('previews existing files during dry-run without requiring force', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));

        expect(runCliWithCapturedOutput(['init', '--cwd', cwd]).code).toBe(0);
        writeJson(join(cwd, 'package.json'), {
            name: 'cli-test-client',
            private: true,
            dependencies: {},
        });

        const targetPath = join(cwd, 'src/ui/components/button/button.component.ts');
        mkdirSync(dirname(targetPath), { recursive: true });
        writeFileSync(targetPath, 'existing');

        const result = runCliWithCapturedOutput(['add', 'button', '--cwd', cwd, '--dry-run']);

        expect(result.code).toBe(0);
        expect(result.stdout).toContain(
            'conflict src/ui/components/button/button.component.ts (button)',
        );
        expect(readFileSync(targetPath, 'utf8')).toBe('existing');
    });

    it('updates package.json dependencies from repository peer versions', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));

        expect(runCliWithCapturedOutput(['init', '--cwd', cwd]).code).toBe(0);
        writeJson(join(cwd, 'package.json'), {
            name: 'cli-test-client',
            private: true,
            dependencies: {},
        });

        const result = runCliWithCapturedOutput(['add', 'button', '--cwd', cwd]);
        const packageJson = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')) as {
            dependencies: Record<string, string>;
        };

        expect(result.code).toBe(0);
        const peers = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8')) as {
            peerDependencies: Record<string, string>;
        };
        expect(packageJson.dependencies).toMatchObject({
            '@angular/core': peers.peerDependencies['@angular/core'],
            clsx: peers.peerDependencies['clsx'],
            'tailwind-merge': peers.peerDependencies['tailwind-merge'],
        });
        expect(result.stdout.at(-1)).toContain('Run your package manager install');
    });

    it('deduplicates files shared by explicitly requested registry items', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));

        expect(runCliWithCapturedOutput(['init', '--cwd', cwd]).code).toBe(0);
        writeJson(join(cwd, 'package.json'), {
            name: 'cli-test-client',
            private: true,
            dependencies: {},
        });

        const result = runCliWithCapturedOutput([
            'add',
            'input',
            'input-primitive',
            '--cwd',
            cwd,
            '--dry-run',
        ]);
        const sharedFileLines = result.stdout.filter((line) =>
            line.includes('components/input/input.directive.ts'),
        );

        expect(result.code).toBe(0);
        expect(sharedFileLines).toHaveLength(1);
    });

    it('installs shared overlay sources required by overlay components', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));

        expect(runCliWithCapturedOutput(['init', '--cwd', cwd]).code).toBe(0);
        writeJson(join(cwd, 'package.json'), {
            name: 'cli-test-client',
            private: true,
            dependencies: {},
        });

        const result = runCliWithCapturedOutput(['add', 'dialog', 'combobox', '--cwd', cwd]);

        expect(result.code).toBe(0);
        expect(existsSync(join(cwd, 'src/ui/core/overlay/body-scroll-lock.ts'))).toBe(true);
        expect(existsSync(join(cwd, 'src/ui/core/overlay/connected-position.ts'))).toBe(true);
        expect(existsSync(join(cwd, 'src/ui/core/overlay/index.ts'))).toBe(true);
    });

    it('rejects registry source paths outside the registry root before view-file can read them', () => {
        const item = {
            name: 'unsafe',
            type: 'registry:ui',
            title: 'Unsafe',
            description: 'Unsafe source path.',
            files: [
                {
                    path: '/etc/hosts',
                    type: 'registry:ui',
                    target: 'components/unsafe/hosts.ts',
                },
            ],
            dependencies: [],
            registryDependencies: [],
        };
        const registryRoot = createRegistryRoot(item);
        const result = runCliWithCapturedOutput(
            ['view-file', 'unsafe', '/etc/hosts'],
            registryRoot,
        );

        expect(result.code).toBe(1);
        expect(result.stdout).toEqual([]);
        expect(result.stderr.join('\n')).toContain(
            'registry.items[0].files[0].path must be a portable relative path',
        );
    });

    it('rejects registry targets that escape an alias root', () => {
        const item = {
            name: 'unsafe',
            type: 'registry:ui',
            title: 'Unsafe',
            description: 'Unsafe target path.',
            files: [
                {
                    path: 'packages/ui/components/button/button.component.ts',
                    type: 'registry:ui',
                    target: 'components/../../package.json',
                },
            ],
            dependencies: [],
            registryDependencies: [],
        };
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));
        const registryRoot = createRegistryRoot(item);

        writeClientConfig(cwd);

        const result = runCliWithCapturedOutput(
            ['add', 'unsafe', '--cwd', cwd, '--force'],
            registryRoot,
        );

        expect(result.code).toBe(1);
        expect(result.stderr.join('\n')).toContain(
            'registry.items[0].files[0].target must not contain empty, "." or ".." segments',
        );
        expect(readFileSync(join(cwd, 'iex-ui.config.json'), 'utf8')).toContain(
            'src/ui/components',
        );
    });

    it('rejects config aliases that try to escape their configured root', () => {
        const item = {
            name: 'unsafe',
            type: 'registry:ui',
            title: 'Unsafe',
            description: 'Unsafe config alias.',
            files: [
                {
                    path: 'packages/ui/components/button/button.component.ts',
                    type: 'registry:ui',
                    target: 'components/button/button.component.ts',
                },
            ],
            dependencies: [],
            registryDependencies: [],
        };
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-cli-'));
        const registryRoot = createRegistryRoot(item);

        writeClientConfig(cwd, {
            components: 'src/ui/components/../..',
        });

        const result = runCliWithCapturedOutput(
            ['add', 'unsafe', '--cwd', cwd, '--force'],
            registryRoot,
        );

        expect(result.code).toBe(1);
        expect(result.stderr.join('\n')).toContain(
            'config alias "components" must not contain empty, "." or ".." segments',
        );
        expect(existsSync(join(cwd, 'src/package.json'))).toBe(false);
    });
});

/**
 * Run diagnostics on the real graph. Comparing source sizes must leave project settings untouched
 * and distinguish raw files from an Angular bundle.
 */
describe('catalog analysis and project diagnostics', () => {
    it('counts shared sources once and explains direct dependencies', () => {
        const result = runCliWithCapturedOutput(['compare', 'button', 'input', '--json']);
        expect(result.code, result.stderr.join('\n')).toBe(0);
        const report = requireJsonObject(JSON.parse(result.stdout.join('')), 'report');
        expect(report).toMatchObject({
            items: [
                { name: 'button', sourceBytes: expect.any(Number), files: expect.any(Number) },
                { name: 'input', sourceBytes: expect.any(Number), files: expect.any(Number) },
            ],
            total: {
                sourceBytes: expect.any(Number),
                gzipSourceBytes: expect.any(Number),
                sharedFiles: expect.any(Number),
                packages: expect.arrayContaining(['@angular/core']),
            },
        });
        const summary = requireJsonObject(report['total'], 'total');
        expect(summary['sharedFiles']).toBeGreaterThan(0);
        expect(summary['sourceBytes']).toBeGreaterThan(Number(summary['gzipSourceBytes']));
    });

    it.each(['analyze', 'size', 'explain', 'duplicates'])('supports %s without initialization', (operation) => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-analysis-'));
        const result = runCliWithCapturedOutput([operation, 'select', '--json', '--cwd', cwd]);
        expect(result.code, result.stderr.join('\n')).toBe(0);
        expect(JSON.parse(result.stdout.join(''))).toMatchObject({
            items: [{ name: 'select' }],
            total: { packages: expect.arrayContaining(['@angular/core']) },
        });
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(false);
    });

    it('detects an incompatible Angular version without rewriting files', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-doctor-'));
        writeJson(join(cwd, 'package.json'), { dependencies: { '@angular/core': '19.0.0' } });
        const result = runCliWithCapturedOutput(['doctor', '--cwd', cwd, '--json']);
        expect(result.code).toBe(1);
        expect(JSON.parse(result.stdout.join(''))).toMatchObject({
            compatible: false,
            issues: expect.arrayContaining([expect.stringContaining('@angular/core')]),
        });
        expect(readJsonFile(join(cwd, 'package.json'))).toEqual({ dependencies: { '@angular/core': '19.0.0' } });
    });
});

it('distinguishes an unregistered namespace from the local registry in the CLI', async () => {
    const { spawnSync } = await import('node:child_process');
    const cwd = mkdtempSync(join(tmpdir(), 'iex-ui-remote-'));
    writeClientConfig(cwd);
    const entry = join(rootDir, 'packages/cli/dist/index.js');
    const result = spawnSync(process.execPath, [entry, 'registry', 'list', '@unknown', '--cwd', cwd], { encoding: 'utf8' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('@unknown');
    expect(result.stdout).toBe('');
});
