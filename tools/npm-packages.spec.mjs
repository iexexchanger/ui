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
        license: 'UNLICENSED',
        publishConfig: { access: 'public', registry: 'https://registry.npmjs.org/' },
    });
    expect(manifest).not.toHaveProperty('scripts');
    expect(manifest).not.toHaveProperty('private');
    expect(() => publicManifest(cli, '2.0.1')).toThrow(/matching private CLI/);
    expect(() => publicManifest(manifest, version)).toThrow(/matching private CLI/);
});

it('pins the installation examples and the MCP launcher to the same release', () => {
    const root = mkdtempSync(join(tmpdir(), 'iex-npm-readme-'));
    try {
        const schemas = join(root, 'package/catalog/registry/schema');
        mkdirSync(schemas, { recursive: true });
        mkdirSync(join(root, 'package/schema'));
        for (const file of ['iex-ui-config.schema.json', 'iex-registry.schema.json']) {
            writeFileSync(join(schemas, file), '{}');
        }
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
        for (const pkg of [packages, packages.schema]) {
            const readme = execFileSync(
                'tar',
                ['-xOf', join(root, pkg.archive), 'package/README.md'],
                {
                    encoding: 'utf8',
                },
            );
            expect(readme).toContain(pkg.name + '@' + version);
            expect(readme).toContain('./' + pkg.archive);
        }
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});
