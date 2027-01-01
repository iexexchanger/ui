// @ts-check
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { packNpmPackages, publicManifest } from './npm-packages.mjs';

const version = '2.0.1-rc.1';
const cli = {
    name: '@iexexchanger/iex-ui-cli',
    version,
    private: true,
    bin: { 'iex-ui': 'bin/iex-ui.js' },
    scripts: { prepare: 'exit 1' },
    dependencies: {
        '@angular/compiler': '22.2.6',
        postcss: '8.5.10',
        semver: '7.7.4',
        typescript: '6.0.3',
    },
};

it('only projects the matching private CLI into a public npm package', () => {
    const manifest = publicManifest(cli, version);
    expect(manifest).toMatchObject({
        name: '@iexexchanger/ui-cli',
        license: 'SEE LICENSE IN LICENSE',
        publishConfig: { access: 'public', registry: 'https://registry.npmjs.org/' },
    });
    expect(manifest).not.toHaveProperty('scripts');
    expect(manifest).not.toHaveProperty('private');
    expect(() => publicManifest(cli, '2.0.1')).toThrow(/matching private CLI/);
    expect(() => publicManifest(manifest, version)).toThrow(/matching private CLI/);
});

/**
 * Verify the files consumers receive. The CLI and Skills read from different paths,
 * and both package guides and license notices must survive npm's file selection.
 */
it('ships the project skill at both discovery paths and keeps install commands version independent', () => {
    const root = mkdtempSync(join(tmpdir(), 'iex-npm-readme-'));
    try {
        const schemas = join(root, 'package/catalog/registry/schema');
        mkdirSync(schemas, { recursive: true });
        mkdirSync(join(root, 'package/schema'));
        for (const file of ['iex-ui-config.schema.json', 'iex-registry.schema.json']) {
            writeFileSync(join(schemas, file), '{}');
        }
        const skill = 'skills/iex-ui/SKILL.md';
        const instructions = readFileSync(skill, 'utf8');
        mkdirSync(join(root, 'package/catalog/skills/iex-ui'), { recursive: true });
        writeFileSync(join(root, 'package/catalog', skill), instructions);
        const packages = packNpmPackages(root, cli, version);
        const server = JSON.parse(readFileSync(join(root, 'server.json'), 'utf8'));
        expect(server).toMatchObject({
            name: publicManifest(cli, version).mcpName,
            version,
            packages: [
                {
                    identifier: packages.name,
                    version,
                    transport: { type: 'stdio' },
                    packageArguments: [{ type: 'positional', value: 'mcp' }],
                },
            ],
        });
        for (const { kind, pkg } of [
            { kind: 'cli', pkg: packages },
            { kind: 'schema', pkg: packages.schema },
        ]) {
            const archive = join(root, pkg.archive);
            const manifest = execFileSync('tar', ['-xOf', archive, 'package/package.json'], {
                encoding: 'utf8',
            });
            expect(JSON.parse(manifest)).toMatchObject({
                name: pkg.name,
                version,
                license: 'SEE LICENSE IN LICENSE',
            });
            const license = execFileSync('tar', ['-xOf', archive, 'package/LICENSE']);
            expect(license).toEqual(readFileSync('LICENSE'));
            expect(license.toString('utf8')).toContain('iEXExchanger. All rights reserved.');
            const readme = execFileSync('tar', ['-xOf', archive, 'package/README.md'], {
                encoding: 'utf8',
            });
            const members = execFileSync('tar', ['-tf', archive], { encoding: 'utf8' }).split('\n');
            if (kind === 'cli') {
                for (const path of ['package/' + skill, 'package/catalog/' + skill]) {
                    expect(members).toContain(path);
                    const installed = execFileSync('tar', ['-xOf', archive, path], {
                        encoding: 'utf8',
                    });
                    expect(installed).toBe(instructions);
                }
            } else {
                expect(members).not.toContain('package/' + skill);
            }
            const directory = join('packages', kind);
            const source = readFileSync(join(directory, 'README.md'), 'utf8');
            for (const guide of [source, readme]) {
                const commands = guide.split(/[\n`]/);
                expect(commands).toContain('npm install --save-dev ' + pkg.name);
                expect(commands).toContain('pnpm add -D ' + pkg.name);
                expect(guide).not.toContain(version);
                expect(guide).not.toContain('{{version}}');
                expect(guide).not.toMatch(/@iexexchanger\/ui-(?:cli|schema)@[~^]?v?\d/);
                expect(guide).not.toMatch(/\.tgz|\barchives?\b|--(?:save-)?exact|\s-E\b/i);
                if (kind === 'cli') {
                    expect(commands).toContain('npx @iexexchanger/ui-cli@latest init');
                    expect(commands).toContain('npx @iexexchanger/ui-cli@latest add alert');
                    expect(guide).toContain(
                        'pnpm exec iex-ui init --preset graphite\npnpm install\npnpm exec iex-ui add ',
                    );
                }
            }
            expect(readme).toBe(readFileSync(join(directory, 'README.npm.md'), 'utf8'));
        }
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});
