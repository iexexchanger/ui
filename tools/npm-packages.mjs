// @ts-check
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { assertPublicCliManifest, privateCliPackage, publicCliPackage } from './verify-archive.mjs';

export const schemaPackage = '@iexexchanger/ui-schema';
const serverName = 'io.github.iexexchanger/ui';
const repository = 'https://github.com/iexexchanger/ui';
const skillPath = 'skills/iex-ui/SKILL.md';

/**
 * Use the npm tarball name for scoped releases so the verifier can install
 * a matching pair without consulting a mutable registry tag.
 * @param {string} name Scoped public package name.
 * @param {string} version Validated release version.
 * @returns {string} Filename relative to the release directory.
 */
export function archiveName(name, version) {
    return name.slice(1).replace('/', '-') + '-' + version + '.tgz';
}

/**
 * Both public packages are built outside the workspaces. Do not inherit
 * development scripts, local protocols or unpublished workspace entry points.
 * Both archives ship the same license at the path declared here.
 * @param {'cli' | 'schema'} kind Source workspace.
 * @param {string} version Exact release version.
 */
function metadata(kind, version) {
    return {
        name: kind === 'cli' ? publicCliPackage : schemaPackage,
        version,
        type: 'module',
        license: 'SEE LICENSE IN LICENSE',
        homepage: 'https://ui.iexexchanger.com',
        repository: {
            type: 'git',
            url: 'git+' + repository + '.git',
            directory: 'packages/' + kind,
        },
        bugs: { url: repository + '/issues' },
        publishConfig: { access: 'public', registry: 'https://registry.npmjs.org/' },
    };
}

/**
 * Project only the runtime fields of the verified private CLI into the public
 * manifest. Expose just the project skill to dependency scanners and keep the
 * embedded validators available offline.
 * @param {Record<string, unknown>} cli Manifest produced by the checkout pack command.
 * @param {string} version Validated version shared with the registry.
 */
export function publicManifest(cli, version) {
    if (
        cli['name'] !== privateCliPackage ||
        cli['version'] !== version ||
        cli['private'] !== true
    ) {
        throw new Error('Expected the matching private CLI build.');
    }
    const manifest = {
        ...metadata('cli', version),
        description:
            'Install and update editable Angular components with Tailwind CSS and local MCP tools.',
        bin: cli['bin'],
        engines: cli['engines'],
        imports: cli['imports'],
        dependencies: cli['dependencies'],
        iexRegistryRevision: cli['iexRegistryRevision'],
        mcpName: serverName,
        files: [
            'bin',
            'cli',
            'schema',
            'catalog',
            skillPath,
            'apps/app/public',
            'THIRD_PARTY_NOTICES.md',
        ],
    };
    assertPublicCliManifest(manifest);
    return manifest;
}

/**
 * Stage the exact JavaScript shipped with the CLI alongside declarations
 * from that build. Orphaned declarations in dist never enter the package.
 * @param {string} staging Fresh CLI staging directory.
 * @param {string} destination Separate schema workspace inside the staging lock.
 * @param {string} version Exact release version.
 */
function prepareSchema(staging, destination, version) {
    const output = join(destination, 'dist');
    mkdirSync(output, { recursive: true });
    const runtime = join(staging, 'schema');
    for (const file of readdirSync(runtime)) {
        if (!file.endsWith('.js')) throw new Error('Unexpected embedded schema file.');
        const types = basename(file, '.js') + '.d.ts';
        copyFileSync(join(runtime, file), join(output, file));
        copyFileSync(join('packages/schema/dist', types), join(output, types));
    }
    for (const [source, name] of [
        ['iex-ui-config.schema.json', 'config.schema.json'],
        ['iex-registry.schema.json', 'registry.schema.json'],
    ]) {
        copyFileSync(join(staging, 'catalog/registry/schema', source), join(destination, name));
    }
    return {
        ...metadata('schema', version),
        description: 'TypeScript types, validators, JSON Schemas and design tokens for iEX UI.',
        types: './dist/index.d.ts',
        exports: {
            '.': { types: './dist/index.d.ts', import: './dist/index.js' },
            './config.schema.json': './config.schema.json',
            './registry.schema.json': './registry.schema.json',
        },
        files: ['dist', 'config.schema.json', 'registry.schema.json'],
    };
}

/**
 * Copy the consumer guide and repository license to each package root. npm includes
 * the root LICENSE alongside the README even when the package uses a files list.
 * Disable lifecycle scripts and verify the archive name before releasing the staging directory.
 * @param {string} directory Disposable package root one level below the release.
 * @param {'cli' | 'schema'} kind Source of the consumer README.
 * @param {{ name: string, version: string }} manifest Public package metadata.
 * @returns {string} Exact archive filename.
 */
function pack(directory, kind, manifest) {
    copyFileSync('LICENSE', join(directory, 'LICENSE'));
    copyFileSync(join('packages', kind, 'README.npm.md'), join(directory, 'README.md'));
    writeFileSync(join(directory, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
    const filename = archiveName(manifest.name, manifest.version);
    const actual = execFileSync(
        'npm',
        ['pack', '--ignore-scripts', '--silent', '--pack-destination', '..'],
        {
            cwd: directory,
            encoding: 'utf8',
        },
    ).trim();
    if (actual !== filename) throw new Error('Unexpected npm pack output for ' + manifest.name);
    return filename;
}

/**
 * Produce both archives and optional MCP directory metadata locally. The
 * launcher accepts the mcp subcommand on stdio. Skills clients scan the package
 * root, while the CLI reads the bundled catalog. Both use the same source.
 * @param {string} directory Temporary release root.
 * @param {Record<string, unknown>} cli Already verified CLI metadata.
 * @param {string} version Exact public package version.
 */
export function packNpmPackages(directory, cli, version) {
    const staging = join(directory, 'package');
    const schemaRoot = join(directory, 'schema');
    const manifest = publicManifest(cli, version);
    const schema = prepareSchema(staging, schemaRoot, version);
    const schemaArchive = pack(schemaRoot, 'schema', schema);
    rmSync(schemaRoot, { recursive: true });
    mkdirSync(join(staging, 'skills/iex-ui'), { recursive: true });
    copyFileSync(join(staging, 'catalog', skillPath), join(staging, skillPath));
    const archive = pack(staging, 'cli', manifest);
    const server = {
        $schema: 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
        name: serverName,
        title: 'iEX UI',
        description: 'Browse Angular components and preview local installations with iEX UI.',
        repository: { url: repository, source: 'github' },
        version,
        packages: [
            {
                registryType: 'npm',
                identifier: manifest.name,
                version,
                transport: { type: 'stdio' },
                packageArguments: [{ type: 'positional', value: 'mcp' }],
            },
        ],
    };
    writeFileSync(join(directory, 'server.json'), JSON.stringify(server, null, 2) + '\n', {
        flag: 'wx',
    });
    return {
        archive,
        name: manifest.name,
        schema: { name: schema.name, version, archive: schemaArchive },
    };
}
