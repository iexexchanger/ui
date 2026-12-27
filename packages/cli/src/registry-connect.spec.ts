import {
    existsSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli } from './index';
import { requireJsonObject, type JsonObject } from './json';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const url = 'https://catalog.example.org/1.2.3/r/{name}.json';
const directories: string[] = [];

afterEach(() => {
    for (const path of directories.splice(0)) {
        rmSync(path, { recursive: true, force: true });
    }
});

/**
 * Exercise the public argument parser and capture diagnostics from a single consumer.
 * The optional hook simulates an editor saving a file during the review.
 */
function invoke(
    cwd: string,
    args: readonly string[],
    onOutput?: () => void,
): { code: number; output: string } {
    const messages: string[] = [];
    const code = runCli([...args, '--cwd', cwd], root, {
        stdout: (message: string): void => {
            messages.push(message);
            onOutput?.();
        },
        stderr: (message: string): void => {
            messages.push(message);
        },
    });
    return { code, output: messages.join('\n') };
}

/**
 * Read JSON files written by the CLI without assuming the shape of their fields.
 */
function object(path: string): JsonObject {
    return requireJsonObject(JSON.parse(readFileSync(path, 'utf8')), path);
}

/**
 * Model the default Angular CLI layout where init writes import aliases to the selected
 * application's tsconfig and leaves the JSONC workspace root alone.
 */
function workspace(multiple = false): string {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), 'iex-registry-connect-')));
    directories.push(cwd);
    const projects: JsonObject = {};
    for (const name of multiple ? ['app', 'sibling'] : ['app']) {
        const tsConfig = `tsconfig.${name}.json`;
        projects[name] = {
            projectType: 'application',
            architect: { build: { options: { tsConfig } } },
        };
        writeFileSync(join(cwd, tsConfig), '{"extends": "./tsconfig.json"}');
    }
    writeFileSync(join(cwd, 'angular.json'), JSON.stringify({ projects }));
    const peer = requireJsonObject(object(join(root, 'package.json'))['peerDependencies'], 'peers');
    writeFileSync(
        join(cwd, 'package.json'),
        JSON.stringify({ dependencies: { '@angular/core': peer['@angular/core'] } }),
    );
    writeFileSync(
        join(cwd, 'tsconfig.json'),
        '{\r\n  // Keep this comment.\r\n  "compilerOptions": {"paths": {"@domain/*": ["./domain/*"],}},\r\n}\r\n',
    );
    const result = invoke(cwd, ['init', '--project', 'app']);
    expect(result.code, result.output).toBe(0);
    return cwd;
}

describe('registry connect for components.json', () => {
    it('previews root mappings and the namespace without changing the Angular project', () => {
        const cwd = workspace();
        const tsconfig = join(cwd, 'tsconfig.json');
        const contents = readFileSync(tsconfig);
        const preview = invoke(cwd, ['registry', 'connect', url, '--json']);
        expect(preview.code, preview.output).toBe(0);
        expect(JSON.parse(preview.output)).toMatchObject({
            applied: false,
            registry: { '@iex-ui': url },
            aliases: { components: '@ui/components', ui: '@ui/components', utils: '@ui/utils' },
            files: expect.arrayContaining(['components.json', 'tsconfig.json']),
        });
        expect(readFileSync(tsconfig)).toEqual(contents);
        expect(existsSync(join(cwd, 'components.json'))).toBe(false);
    });

    it('reports workspace-relative paths from a linked cwd and protects incompatible flags', () => {
        const cwd = workspace();
        const link = join(cwd, 'linked');
        symlinkSync(cwd, link, 'dir');
        const preview = invoke(link, ['registry', 'connect', url, '--dry-run', '--json']);
        expect(preview.code, preview.output).toBe(0);
        expect(JSON.parse(preview.output)).toMatchObject({
            files: expect.arrayContaining(['components.json', 'tsconfig.json']),
        });
        for (const flag of ['--dry-run', '--force']) {
            expect(invoke(cwd, ['registry', 'connect', url, flag, '--apply']).code).toBe(1);
        }
        expect(existsSync(join(cwd, 'components.json'))).toBe(false);
    });

    it('preserves JSONC comments, inherited aliases, local registries and idempotent file bytes', () => {
        const cwd = workspace();
        const tsconfig = join(cwd, 'tsconfig.json');
        const components = join(cwd, 'components.json');
        const privateRegistry = {
            url: 'https://example.org/{name}.json',
            headers: { key: 'private' },
        };
        writeFileSync(
            components,
            JSON.stringify({ style: 'custom', registries: { '@other': privateRegistry } }),
        );
        const result = invoke(cwd, ['registry', 'connect', url, '--apply', '--json']);
        expect(result.code, result.output).toBe(0);
        expect(result.output).not.toContain('private');
        expect(JSON.parse(result.output)).toMatchObject({ applied: true, discoveryOnly: false });
        expect(object(components)).toMatchObject({
            style: 'custom',
            aliases: { components: '@ui/components', ui: '@ui/components', utils: '@ui/utils' },
            registries: { '@iex-ui': url, '@other': privateRegistry },
        });
        const saved = readFileSync(tsconfig, 'utf8');
        expect(saved).toContain('// Keep this comment.\r\n');
        expect(saved).toContain('"@domain/*": ["./domain/*"]');
        expect(saved).toContain('"@ui/components/*"');
        expect(saved).not.toContain('@angular/localize');
        const original = readFileSync(components);
        const repeat = invoke(cwd, ['registry', 'connect', url, '--apply', '--json']);
        expect(repeat.code, repeat.output).toBe(0);
        expect(JSON.parse(repeat.output)).toMatchObject({ files: [] });
        expect(readFileSync(tsconfig, 'utf8')).toBe(saved);
        expect(readFileSync(components)).toEqual(original);
    });

    it('checks the selected app, supports a custom import prefix and leaves sibling files alone', () => {
        const cwd = workspace(true);
        const config = join(cwd, 'iex-ui.config.json');
        const sibling = join(cwd, 'tsconfig.sibling.json');
        const previous = readFileSync(sibling);
        const rejected = invoke(cwd, ['registry', 'connect', url, '--apply']);
        expect(rejected.code).toBe(1);
        expect(rejected.output).toContain('--project');
        writeFileSync(
            config,
            JSON.stringify({ ...object(config), importPrefix: '@team/ui', icons: 'none' }),
        );
        const init = invoke(cwd, ['init', '--project', 'app']);
        expect(init.code, init.output).toBe(0);
        const local = 'http://127.0.0.1:9000/r/{name}.json';
        const result = invoke(cwd, [
            'registry',
            'connect',
            local,
            '--project',
            'app',
            '--apply',
            '--json',
        ]);
        expect(result.code, result.output).toBe(0);
        expect(JSON.parse(result.output)).toMatchObject({ discoveryOnly: true });
        expect(object(join(cwd, 'components.json'))).toMatchObject({
            aliases: { components: '@team/ui/components', utils: '@team/ui/utils' },
            registries: { '@iex-ui': local },
        });
        expect(readFileSync(join(cwd, 'tsconfig.json'), 'utf8')).toContain('"@team/ui/*"');
        expect(readFileSync(sibling)).toEqual(previous);
    });

    it('recommends native installation when npm could move only part of a pinned Angular release', () => {
        const cwd = workspace();
        const filename = join(cwd, 'package.json');
        const manifest = object(filename);
        const dependencies = requireJsonObject(manifest['dependencies'], 'dependencies');
        dependencies['@angular/platform-browser'] = '22.2.6';
        const original = JSON.stringify(manifest);
        writeFileSync(filename, original);
        const preview = invoke(cwd, ['registry', 'connect', url, '--json']);
        expect(preview.code, preview.output).toBe(0);
        expect(JSON.parse(preview.output)).toMatchObject({
            discoveryOnly: true,
            pinnedAngular: ['@angular/platform-browser'],
        });
        expect(readFileSync(filename, 'utf8')).toBe(original);
    });

    it.each([
        { registries: { '@iex-ui': 'https://another.example.org/r/{name}.json' } },
        { aliases: { ui: '@app/forms' } },
        { tailwind: { css: 'src/other.css' } },
    ])('keeps competing components.json settings without changing TypeScript paths', (settings) => {
        const cwd = workspace();
        const components = join(cwd, 'components.json');
        const original = JSON.stringify(settings);
        const tsconfig = join(cwd, 'tsconfig.json');
        const before = readFileSync(tsconfig);
        writeFileSync(components, original);
        const result = invoke(cwd, ['registry', 'connect', url, '--apply']);
        expect(result.code).toBe(1);
        expect(result.output).toContain('Conflicting');
        expect(readFileSync(components, 'utf8')).toBe(original);
        expect(readFileSync(tsconfig)).toEqual(before);
    });

    it.each(['tsconfig.json', 'tsconfig.app.json'])('stops on conflicting paths in %s', (name) => {
        const cwd = workspace();
        const path = join(cwd, name);
        const original = '{"compilerOptions":{"paths":{"@ui/*":["./other/*"]}}}';
        writeFileSync(path, original);
        const result = invoke(cwd, ['registry', 'connect', url, '--apply']);
        expect(result.code).toBe(1);
        expect(result.output).toContain('Conflicting TypeScript mapping');
        expect(readFileSync(path, 'utf8')).toBe(original);
        expect(existsSync(join(cwd, 'components.json'))).toBe(false);
    });

    it('rejects unsafe or ambiguous endpoints without printing credentials', () => {
        const cwd = workspace();
        for (const address of [
            'https://secret@example.org/{name}.json',
            'https:///example.org/{name}.json',
            'https://example.org/{name}.json?token=secret',
            'https://example.org/{name}/{name}.json',
            'https://example.org/registry.json',
            'http://example.org/r/{name}.json',
            'file:///tmp/{name}.json',
        ]) {
            const result = invoke(cwd, ['registry', 'connect', address, '--apply']);
            expect(result.code, address).toBe(1);
            expect(result.output).toContain('HTTPS');
            expect(result.output).not.toContain('secret');
        }
        expect(existsSync(join(cwd, 'components.json'))).toBe(false);
    });

    it('rejects duplicate registry keys and malformed JSON without disclosing private data', () => {
        const cwd = workspace();
        const components = join(cwd, 'components.json');
        for (const contents of [
            '{"secret": "private",}',
            '{"registries":{"@iex-ui":"private"},"registries":{}}',
        ]) {
            writeFileSync(components, contents);
            const result = invoke(cwd, ['registry', 'connect', url, '--apply']);
            expect(result.code).toBe(1);
            expect(result.output).toContain('components.json');
            expect(result.output).not.toContain('private');
            expect(readFileSync(components, 'utf8')).toBe(contents);
        }
    });

    it('preserves a concurrent save and leaves the second file untouched', () => {
        const cwd = workspace();
        const components = join(cwd, 'components.json');
        const tsconfig = join(cwd, 'tsconfig.json');
        const original = readFileSync(tsconfig);
        const result = invoke(cwd, ['registry', 'connect', url, '--apply'], () => {
            writeFileSync(components, '{"style":"saved"}');
        });
        expect(result.code).toBe(1);
        expect(result.output).toContain('changed during review');
        expect(object(components)).toEqual({ style: 'saved' });
        expect(readFileSync(tsconfig)).toEqual(original);
    });

    it('refuses a components.json symlink even if its target is inside the application', () => {
        const cwd = workspace();
        const target = join(cwd, 'personal.json');
        writeFileSync(target, '{}');
        symlinkSync(target, join(cwd, 'components.json'));
        const result = invoke(cwd, ['registry', 'connect', url, '--apply']);
        expect(result.code).toBe(1);
        expect(readFileSync(target, 'utf8')).toBe('{}');
    });
});
