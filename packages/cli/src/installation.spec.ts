import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { runCli } from './index';
import { formatFileDiff, readInstallManifest } from './installation';
import { createProjectSetup } from './setup';
import { readDeclaredDependencies, assertCompatibleDependency } from './compatibility';
import { requireJsonObject } from './json';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const temporaryDirectories: string[] = [];

afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
        rmSync(directory, { recursive: true, force: true });
    }
});

/** Remove the temporary project even if the test fails. */
function createProject(): string {
    const directory = realpathSync(mkdtempSync(join(tmpdir(), 'iex-ui-setup-review-')));
    temporaryDirectories.push(directory);
    return directory;
}

function writeJson(path: string, value: unknown): void {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(value, null, 2));
}

/** A minimal configuration exercises planning. A separate check builds a real consumer. */
function createAngularProject(): string {
    const cwd = createProject();
    writeJson(join(cwd, 'angular.json'), {
        projects: {
            app: {
                projectType: 'application',
                architect: { build: { options: { tsConfig: 'tsconfig.app.json', styles: [] } } },
            },
        },
    });
    writeJson(join(cwd, 'tsconfig.app.json'), { compilerOptions: { types: [] }, include: ['src/**/*.ts'] });
    const repository = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8')) as {
        peerDependencies: Record<string, string>;
    };
    writeJson(join(cwd, 'package.json'), { dependencies: { '@angular/core': repository.peerDependencies['@angular/core'] } });
    mkdirSync(join(cwd, 'src'));
    writeFileSync(join(cwd, 'src/app.ts'), 'export const application = true;\n');
    return cwd;
}

function templateConfig(): unknown {
    return JSON.parse(readFileSync(join(rootDir, 'templates/angular-app/iex-ui.config.json'), 'utf8'));
}

describe('configuration boundaries and safe updates', () => {
    it('pins missing Angular peers to the app core version during init and keeps existing declarations', () => {
        const cwd = createAngularProject();
        const path = join(cwd, 'package.json');
        const pinned = '22.2.6';
        const existing = {
            dependencies: { '@angular/core': pinned, '@angular/compiler': pinned },
            devDependencies: { '@angular/common': '~22.2.6' },
            peerDependencies: { '@angular/core': '^22.2.6' },
        };
        writeJson(path, existing);
        const before = readFileSync(path, 'utf8');
        const output = { stdout: () => undefined, stderr: () => undefined };
        expect(runCli(['init', '--cwd', cwd, '--dry-run'], rootDir, output)).toBe(0);
        expect(readFileSync(path, 'utf8')).toBe(before);
        expect(runCli(['init', '--cwd', cwd], rootDir, output)).toBe(0);
        const manifest: unknown = JSON.parse(readFileSync(path, 'utf8'));
        expect(manifest).toMatchObject({
            ...existing,
            dependencies: {
                ...existing.dependencies,
                '@angular/localize': pinned,
                '@angular/platform-browser': pinned,
                '@angular/forms': pinned,
                '@angular/cdk': '^22.2.2',
            },
        });
        expect(
            readDeclaredDependencies(requireJsonObject(manifest, 'app')).get('@angular/common'),
        ).toEqual(['~22.2.6']);
        const initialized = readFileSync(path, 'utf8');
        expect(runCli(['init', '--cwd', cwd], rootDir, output)).toBe(0);
        expect(readFileSync(path, 'utf8')).toBe(initialized);
    });

    it('previews and writes exact Angular versions for components added to an existing app', () => {
        const cwd = createAngularProject();
        const path = join(cwd, 'package.json');
        writeJson(path, { dependencies: { '@angular/core': '22.3.4' } });
        writeJson(join(cwd, 'iex-ui.config.json'), templateConfig());
        const lines: string[] = [];
        const output = { stdout: (line: string) => lines.push(line), stderr: () => undefined };
        const args = ['add', 'button', '--cwd', cwd];
        expect(runCli([...args, '--dry-run'], rootDir, output)).toBe(0);
        expect(lines).toContain('add dependency @angular/common@22.3.4');
        expect(readFileSync(path, 'utf8')).not.toContain('@angular/common');
        expect(runCli(args, rootDir, output)).toBe(0);
        expect(readFileSync(path, 'utf8')).not.toContain('@angular/forms');
        expect(runCli(['add', 'drawer', '--cwd', cwd], rootDir, output)).toBe(0);
        expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({
            dependencies: {
                '@angular/core': '22.3.4',
                '@angular/common': '22.3.4',
                '@angular/platform-browser': '22.3.4',
                '@angular/forms': '22.3.4',
                '@angular/cdk': '^22.2.2',
            },
        });
    });

    it('keeps registry ranges when the app allows updates to Angular core', () => {
        const cwd = createAngularProject();
        const output = { stdout: () => undefined, stderr: () => undefined };
        expect(runCli(['init', '--cwd', cwd], rootDir, output)).toBe(0);
        const manifest = readFileSync(join(cwd, 'package.json'), 'utf8');
        expect(JSON.parse(manifest)).toMatchObject({
            dependencies: { '@angular/core': '^22.2.6', '@angular/localize': '^22.2.6' },
        });
        expect(manifest).not.toContain('@angular/forms');
    });

    it('resolves an exact npm comparator without rewriting the original core requirement', () => {
        const cwd = createAngularProject();
        const path = join(cwd, 'package.json');
        writeJson(path, { dependencies: { '@angular/core': '=22.2.6' } });
        const output = { stdout: () => undefined, stderr: () => undefined };
        expect(runCli(['init', '--cwd', cwd], rootDir, output)).toBe(0);
        expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({
            dependencies: { '@angular/core': '=22.2.6', '@angular/localize': '22.2.6' },
        });
    });

    it('reports an incompatible Angular pin before writing application files', () => {
        const cwd = createAngularProject();
        const path = join(cwd, 'package.json');
        writeJson(path, {
            dependencies: { '@angular/core': '22.2.6', '@angular/compiler': '22.3.4' },
        });
        const before = readFileSync(path, 'utf8');
        expect(() => createProjectSetup(rootDir, cwd, templateConfig())).toThrow(
            /@angular\/compiler/,
        );
        expect(readFileSync(path, 'utf8')).toBe(before);
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(false);
    });

    it.each(['init', 'add', 'update', 'migrate'])('%s rejects cssVariables:false before writing to the project', (command) => {
        const cwd = createAngularProject();
        const template = requireJsonObject(templateConfig(), 'template');
        const tailwind = requireJsonObject(template['tailwind'], 'template.tailwind');
        writeJson(join(cwd, 'iex-ui.config.json'), {
            ...template,
            tailwind: { ...tailwind, cssVariables: false },
        });
        const protectedPaths = ['angular.json', 'package.json', 'tsconfig.app.json', 'iex-ui.config.json', 'src/app.ts'];
        const before = new Map(protectedPaths.map((path): [string, Buffer] => [
            path,
            readFileSync(join(cwd, path)),
        ]));
        const errors: string[] = [];
        const items = command === 'init' ? [] : ['button'];

        const result = runCli([command, ...items, '--cwd', cwd], rootDir, {
            stdout: () => undefined,
            stderr: (message) => errors.push(message),
        });

        expect(result).toBe(1);
        expect(errors.join('\n')).toContain(
            'config.tailwind.cssVariables must be true: iEX UI requires semantic CSS variables; static themes are not supported.',
        );
        for (const [path, contents] of before) {
            expect(readFileSync(join(cwd, path))).toEqual(contents);
        }
        expect(existsSync(join(cwd, '.iex-ui'))).toBe(false);
        expect(existsSync(join(cwd, 'src/ui'))).toBe(false);
        expect(existsSync(join(cwd, 'src/tailwind.css'))).toBe(false);
        expect(readInstallManifest(cwd)).toBeNull();
    });

    it('rejects a template with cssVariables:false before setting up an empty directory', () => {
        const cwd = createProject();
        const template = requireJsonObject(templateConfig(), 'template');
        const tailwind = requireJsonObject(template['tailwind'], 'template.tailwind');
        const unsupportedTemplate = {
            ...template,
            tailwind: { ...tailwind, cssVariables: false },
        };

        expect(() => createProjectSetup(rootDir, cwd, unsupportedTemplate)).toThrow(
            'iEX UI requires semantic CSS variables; static themes are not supported.',
        );
        expect(existsSync(join(cwd, '.iex-ui'))).toBe(false);
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(false);
    });

    it.each(['@angular/core', '@angular/common', '@angular/compiler', '@angular/compiler-cli', '@angular/animations', 'typescript'])(
        'init rejects incompatible %s before writing files or installing CDK',
        (name) => {
            const cwd = createAngularProject();
            const packagePath = join(cwd, 'package.json');
            const existing = JSON.parse(readFileSync(packagePath, 'utf8')) as { dependencies: Record<string, string> };
            existing.dependencies[name] = name === 'typescript' ? '^5.0.0' : '^21.0.0';
            writeJson(packagePath, existing);
            const original = readFileSync(packagePath, 'utf8');
            const errors: string[] = [];
            expect(runCli(['init', '--cwd', cwd], rootDir, {
                stdout: () => undefined,
                stderr: (message) => errors.push(message),
            })).toBe(1);
            expect(errors.join('\n')).toContain(`Incompatible dependency ${name}`);
            expect(readFileSync(packagePath, 'utf8')).toBe(original);
            expect(readInstallManifest(cwd)).toBeNull();
        },
    );

    it('init excludes invalid versions of new packages from the installation plan', () => {
        const cwd = createAngularProject();
        const registryRoot = createProject();
        for (const path of ['registry/schema', 'registry/registry.json', 'packages/ui/styles']) {
            cpSync(join(rootDir, path), join(registryRoot, path), { recursive: true });
        }
        const repository = requireJsonObject(
            JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8')),
            'manifest',
        );
        const dev = requireJsonObject(repository['devDependencies'], 'packages');
        writeJson(join(registryRoot, 'package.json'), {
            ...repository,
            devDependencies: { ...dev, tailwindcss: '4..1' },
        });
        expect(() => createProjectSetup(registryRoot, cwd, templateConfig())).toThrow(/tailwindcss/);
    });

    it('does not treat a stable release range as permission to install a beta', () => {
        expect(() => assertCompatibleDependency('adapter', '*', '0.1.0-beta.6')).toThrow(
            /Incompatible dependency adapter/,
        );
        expect(() => assertCompatibleDependency('adapter', '0.1.0-beta.6', '*')).toThrow(
            /Incompatible dependency adapter/,
        );
    });

    it('matches an exact prerelease against a range in the same series', () => {
        expect(() =>
            assertCompatibleDependency('adapter', '^0.1.0-beta.4', '0.1.0-beta.6'),
        ).not.toThrow();
        expect(() =>
            assertCompatibleDependency('adapter', '0.1.0-beta.6', '^0.1.0-beta.4'),
        ).not.toThrow();
        expect(() =>
            assertCompatibleDependency('adapter', '^0.1.0-beta.7', '0.1.0-beta.6'),
        ).toThrow(/Incompatible dependency adapter/);
    });

    it.each(['--cwd', '--project', '--template'])('reports a missing value for %s without propagating an exception', (option) => {
        const errors: string[] = [];
        const code = runCli(['init', option], rootDir, {
            stdout: () => undefined,
            stderr: (message) => errors.push(message),
        });
        expect(code).toBe(1);
        expect(errors).toEqual([`Pass a value after ${option}.`]);
    });

    it('detects an incompatible installed dependency even when peerDependencies is compatible', () => {
        const dependencies = readDeclaredDependencies({
            dependencies: { '@angular/core': '^20.0.0' },
            peerDependencies: { '@angular/core': '^22.0.0' },
        });
        const versions = dependencies.get('@angular/core');
        expect(versions).toEqual(['^20.0.0', '^22.0.0']);
        expect(() => {
            for (const version of versions ?? []) {
                assertCompatibleDependency('@angular/core', version, '^22.0.3');
            }
        }).toThrow('Incompatible dependency @angular/core');
    });

    it('commented imports do not prevent loading the actual styles', () => {
        const cwd = createAngularProject();
        const comment = '/* @import "tailwindcss"; @import "./ui/styles/foundation.css"; */\n';
        writeFileSync(join(cwd, 'src/tailwind.css'), comment);
        const plan = createProjectSetup(rootDir, cwd, templateConfig());
        const stylesheet = plan.find((write) => write.targetPath === join(cwd, 'src/tailwind.css'));
        expect(stylesheet?.contents).toContain('@import "tailwindcss";\n@import "./ui/styles/foundation.css";');
        expect(stylesheet?.contents).toContain(comment);
    });

    it('loads a hidden foundation directory through a local CSS path', () => {
        const cwd = createAngularProject();
        const template = requireJsonObject(templateConfig(), 'template');
        const aliases = requireJsonObject(template['aliases'], 'template.aliases');
        const config = { ...template, aliases: { ...aliases, styles: 'src/.theme' } };
        const plan = createProjectSetup(rootDir, cwd, config);
        const stylesheet = plan.find((write) => write.targetPath === join(cwd, 'src/tailwind.css'));

        expect(stylesheet?.contents).toContain('@import "./.theme/foundation.css";');
        expect(stylesheet?.contents).toContain('@source "./.theme";');
    });

    it('preserves the existing PostCSS plugin options', () => {
        const cwd = createAngularProject();
        const postcssPath = join(cwd, 'postcss.config.json');
        const original = { plugins: { '@tailwindcss/postcss': { optimize: false } } };
        writeJson(postcssPath, original);
        const plan = createProjectSetup(rootDir, cwd, templateConfig());
        const postcss = plan.find((write) => write.targetPath === postcssPath);
        const contents = postcss ? Buffer.from(postcss.contents).toString('utf8') : readFileSync(postcssPath, 'utf8');
        expect(JSON.parse(contents)).toEqual(original);
        expect(plan.some((write) => write.targetPath === join(cwd, '.postcssrc.json'))).toBe(false);
    });

    it('rejects an invalid polyfills array entry before changing the configuration', () => {
        const cwd = createAngularProject();
        const angularPath = join(cwd, 'angular.json');
        const angular = {
            projects: {
                app: {
                    projectType: 'application',
                    architect: { build: { options: { tsConfig: 'tsconfig.app.json', polyfills: [42] } } },
                },
            },
        };
        writeJson(angularPath, angular);
        const original = readFileSync(angularPath, 'utf8');
        expect(() => createProjectSetup(rootDir, cwd, templateConfig())).toThrow('Angular polyfills[0]');
        expect(readFileSync(angularPath, 'utf8')).toBe(original);
    });

    it('validates every tracking record before accepting the JSON as typed data', () => {
        const cwd = createProject();
        writeJson(join(cwd, 'iex-ui.lock.json'), {
            schemaVersion: 1,
            registry: '@iexexchanger/iex-ui',
            version: '0.1.0',
            revision: 'a'.repeat(64),
            items: ['button'],
            files: { 'src/button.ts': { item: 'button', hash: 42 } },
        });
        expect(() => readInstallManifest(cwd)).toThrow('must be a non-empty string');
    });

    it('rejects a file whose owner is absent from the installed components list', () => {
        const cwd = createProject();
        writeJson(join(cwd, 'iex-ui.lock.json'), {
            schemaVersion: 1,
            registry: '@iexexchanger/iex-ui',
            version: '0.1.0',
            revision: 'a'.repeat(64),
            items: ['button'],
            files: { 'src/button.ts': { item: 'unknown', hash: 'a'.repeat(64) } },
        });
        expect(() => readInstallManifest(cwd)).toThrow('untracked item');
    });
});

describe('accurate file diffs', () => {
    it('starts additions to an empty file at original line zero', () => {
        expect(formatFileDiff('button.ts', '', 'export {};\n')).toBe([
            '--- local/button.ts', '+++ registry/button.ts', '@@ -0,0 +1,1 @@', '+export {};',
        ].join('\n'));
    });

    it('reports changes to the final newline without losing data', () => {
        expect(formatFileDiff('button.ts', 'export {};', 'export {};\n')).toContain([
            '-export {};', '\\ No newline at end of file', '+export {};',
        ].join('\n'));
    });
});
