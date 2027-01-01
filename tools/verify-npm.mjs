// @ts-check
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { requireObject } from './generation.mjs';
import { archiveName, schemaPackage } from './npm-packages.mjs';
import { artifactDigest } from './stage-release.mjs';
import {
    archiveInputs,
    assertPublicCliManifest,
    consumerSnapshot,
    publicCliPackage,
    recordVerification,
} from './verify-archive.mjs';
import {
    assertInstalledPayload,
    captureRegistrySnapshot,
    consumerDependencies,
    createConsumerWorkspace,
} from './verify-consumers.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Treat both release metadata and installed package manifests as external input.
 * @param {string} file JSON document on disk.
 * @returns {Record<string, unknown>} Top-level object.
 */
function document(file) {
    return requireObject(JSON.parse(readFileSync(file, 'utf8')), file);
}

/**
 * Run the installed commands outside the monorepo, including a complete stdin session for MCP.
 * @param {string} cwd Isolated npm project.
 * @param {string} binary Executable or package bin shim.
 * @param {string[]} args Arguments passed without shell interpolation.
 * @param {string} [input] Newline-delimited JSON-RPC frames.
 * @returns {string} Command output with surrounding whitespace removed.
 */
function run(cwd, binary, args, input = '') {
    return execFileSync(binary, args, {
        cwd,
        input,
        encoding: 'utf8',
        env: { ...process.env, NODE_PATH: '', CI: 'true' },
        timeout: 180_000,
        maxBuffer: 8 * 1024 * 1024,
    }).trim();
}

/**
 * Derive filenames from the requested version, never from paths in release metadata.
 * @param {string} directory Release directory named after the version.
 * @param {string} name Public package name.
 * @param {Record<string, unknown>} [metadata] Optional identity from a staged release.
 */
function candidate(directory, name, metadata) {
    const version = basename(directory);
    const archive = archiveName(name, version);
    const { sha256 } = archiveInputs(join(directory, archive));
    if (metadata) {
        assert.equal(metadata['archive'], archive);
        assert.equal(metadata['version'], version);
        assert.equal(metadata['sha256'], sha256, 'Archive digest mismatch for ' + archive);
    }
    return { name, version, archive, sha256 };
}

/**
 * Install each tarball in a sibling workspace so packages cannot borrow each other's dependencies.
 * @param {string} workspace Empty directory for this package.
 * @param {string} directory Original tarball directory.
 * @param {ReturnType<typeof candidate>} pkg Expected archive identity.
 * @returns {Record<string, unknown>} Installed manifest.
 */
function install(workspace, directory, pkg) {
    mkdirSync(workspace);
    writeFileSync(join(workspace, 'package.json'), '{"private":true,"type":"module"}');
    run(workspace, 'npm', [
        'install',
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        join(directory, pkg.archive),
    ]);
    const manifest = document(join(workspace, 'node_modules', pkg.name, 'package.json'));
    assert.equal(manifest['name'], pkg.name);
    assert.equal(manifest['version'], pkg.version);
    return manifest;
}

/**
 * Compare the installed skill with its bundled source and exercise every tool through
 * both the direct binary and the editor's offline npx command. Use previews of absent
 * components so an accidental write would change the button-only project.
 * @param {string} project Consumer with a real installation lock.
 * @param {string} workspace Isolated npm workspace containing the installed CLI.
 * @param {string} catalog Catalog from the installed CLI archive.
 * @param {string} version Expected server version.
 * @returns {string[]} Names of the tools exercised over stdio.
 */
function verifyAssistant(project, workspace, catalog, version) {
    const binary = join(workspace, 'node_modules/.bin/iex-ui');
    const before = consumerSnapshot(project);
    const skill = run(project, binary, ['skill']);
    assert.match(skill, /^---\nname: iex-ui\ndescription: .+\n---\n/);
    assert.equal(skill, readFileSync(join(catalog, 'skills/iex-ui/SKILL.md'), 'utf8').trimEnd());
    assert.deepEqual(consumerSnapshot(project), before, 'Reading the skill changed files.');
    /** @type {[string, Record<string, unknown>, string][]} */
    const probes = [
        ['get_project_info', {}, '@iexexchanger/iex-ui'],
        ['list_components', {}, 'button'],
        ['search_components', { query: 'uiButton' }, 'button'],
        ['get_component', { name: 'button' }, '@ui/components/button'],
        ['get_examples', { name: 'button' }, 'uiButton'],
        ['get_dependencies', { name: 'select' }, 'select'],
        ['list_blocks', {}, 'search-toolbar'],
        ['get_block', { name: 'search-toolbar' }, 'search-toolbar'],
        ['preview_install', { items: ['select', 'dialog'] }, 'create src/ui/components/select/'],
        [
            'preview_blocks',
            { items: ['search-toolbar'] },
            'src/ui/components/blocks/search-toolbar',
        ],
        ['check_updates', {}, '[]'],
    ];
    const requests = [
        {
            method: 'initialize',
            id: 0,
            params: {
                clientInfo: { name: 'npm-verifier', version },
                protocolVersion: '2025-11-25',
                capabilities: {},
            },
        },
        { method: 'notifications/initialized' },
        { method: 'tools/list', id: 1 },
        ...probes.map(([name, args], index) => ({
            method: 'tools/call',
            id: index + 2,
            params: { name, arguments: args },
        })),
    ];
    const input = requests
        .map((request) => JSON.stringify({ jsonrpc: '2.0', ...request }))
        .join('\n');
    const session = run(project, binary, ['mcp'], input + '\n');
    assert.deepEqual(consumerSnapshot(project), before, 'The MCP session changed files.');
    // An empty cache prevents a previously downloaded package from satisfying the launch.
    const cache = mkdtempSync(join(workspace, 'npm-cache-'));
    const offline = run(
        workspace,
        'npx',
        ['--offline', '--no', '--cache', cache, publicCliPackage, 'mcp', '--cwd', project],
        input + '\n',
    );
    assert.equal(offline, session, 'Offline npx returned different MCP responses.');
    const lines = session.split('\n');
    assert.equal(lines.length, probes.length + 2, 'Unexpected number of MCP responses.');
    const replies = lines.map((line, id) => {
        const response = requireObject(JSON.parse(line), 'MCP response');
        assert.equal(response['jsonrpc'], '2.0');
        assert.equal(response['id'], id);
        assert.equal(response['error'], undefined);
        return requireObject(response['result'], 'MCP result');
    });
    assert.deepEqual(replies[0]['serverInfo'], { name: 'iex-ui', version });
    const tools = replies[1]['tools'];
    assert.ok(Array.isArray(tools));
    const names = tools.map((tool) => {
        const entry = requireObject(tool, 'MCP tool');
        assert.equal(requireObject(entry['annotations'], 'annotations')['readOnlyHint'], true);
        return entry['name'];
    });
    const expected = probes.map(([name]) => name);
    assert.deepEqual(names.sort(), [...expected].sort());
    for (const [index, [name, , fragment]] of probes.entries()) {
        const reply = replies[index + 2];
        assert.notEqual(reply['isError'], true, name);
        const content = reply['content'];
        assert.ok(Array.isArray(content), name);
        const text = requireObject(content[0], name)['text'];
        assert.ok(typeof text === 'string' && text.includes(fragment), name);
    }
    assert.deepEqual(consumerSnapshot(project), before, 'The offline MCP session changed files.');
    return expected;
}

/**
 * Compile the consumer twice to exercise both Node and Angular-style module resolution.
 * Run the same TypeScript program under Node to compare the public schemas with the CLI.
 * @param {string} directory Standalone schema consumer without Angular or the CLI installed.
 * @param {string} project Source of the generated config.
 * @param {string} catalog Catalog in the installed CLI package.
 * @returns {void}
 */
function verifySchema(directory, project, catalog) {
    copyFileSync(join(project, 'iex-ui.config.json'), join(directory, 'config.json'));
    copyFileSync(join(catalog, 'registry/registry.json'), join(directory, 'registry.json'));
    writeFileSync(
        join(directory, 'check.mts'),
        `
import {
    asIexUiConfig, asIexUiRegistry, validateIexUiConfig, validateIexUiRegistry,
    designProfile, extendProfile, getTheme, serializeThemeSource, fromDesignTokens, toDesignTokens,
    type IexUiConfig, type IexUiRegistry,
} from '@iexexchanger/ui-schema';
import configSchema from '@iexexchanger/ui-schema/config.schema.json' with { type: 'json' };
import registrySchema from '@iexexchanger/ui-schema/registry.schema.json' with { type: 'json' };
import settings from './config.json' with { type: 'json' };
import catalog from './registry.json' with { type: 'json' };

const config: IexUiConfig = asIexUiConfig(settings);
const registry: IexUiRegistry = asIexUiRegistry(catalog);
if (config.framework !== 'angular' || !registry.items.some(item => item.name === 'button')) {
    throw new Error('The schema package could not read the installed project.');
}
if (validateIexUiConfig({}).ok || validateIexUiRegistry({}).ok) {
    throw new Error('Validators accepted an empty document.');
}
const profile = extendProfile(designProfile(getTheme('teal')), {
    density: 'compact',
    light: { '--base-brand': '#23528a', '--primary': '{base-brand}' },
});
const restored = fromDesignTokens(toDesignTokens(profile));
if (restored.density !== 'compact' || !serializeThemeSource(restored, 'css').includes('--primary: #23528a;')) {
    throw new Error('Design tokens lost a theme override.');
}
console.log(JSON.stringify({ configSchema, registrySchema }));
`,
    );
    for (const [format, resolution] of [
        ['NodeNext', 'NodeNext'],
        ['ESNext', 'bundler'],
    ]) {
        run(directory, process.execPath, [
            join(root, 'node_modules/typescript/bin/tsc'),
            '--noEmit',
            '--strict',
            '--target',
            'ES2022',
            '--module',
            format,
            '--moduleResolution',
            resolution,
            '--resolveJsonModule',
            'check.mts',
        ]);
    }
    const output = run(directory, process.execPath, ['check.mts']);
    assert.deepEqual(JSON.parse(output), {
        configSchema: document(join(catalog, 'registry/schema/iex-ui-config.schema.json')),
        registrySchema: document(join(catalog, 'registry/schema/iex-registry.schema.json')),
    });
}

/**
 * Check the two independently installable packages. Angular builds and hydration run
 * separately in verify-archive.mjs against the same CLI archive.
 * @returns {void}
 */
function main() {
    const { values } = parseArgs({
        options: { directory: { type: 'string' }, report: { type: 'string' } },
    });
    assert.ok(values.directory, 'Pass --directory dist/npm/<version>.');
    const directory = resolve(values.directory);
    const metadata = join(directory, 'release.json');
    const release = existsSync(metadata) ? document(metadata) : undefined;
    const cli = candidate(directory, publicCliPackage, release);
    const schema = candidate(
        directory,
        schemaPackage,
        release && requireObject(release['schema'], 'schema'),
    );
    if (release) {
        assert.equal(
            artifactDigest(directory),
            release['artifactDigest'],
            'Release artifact digest mismatch',
        );
    }
    // Match process.cwd() when the system temp directory is a symlink, as on macOS.
    const temporary = mkdtempSync(join(realpathSync(tmpdir()), 'iex-npm-'));
    try {
        const workspace = join(temporary, 'cli');
        const consumer = join(temporary, 'schema');
        const project = join(temporary, 'angular');
        const manifest = install(workspace, directory, cli);
        assertPublicCliManifest(manifest);
        const standalone = install(consumer, directory, schema);
        assert.equal(standalone['dependencies'], undefined);
        assert.equal(standalone['scripts'], undefined);
        assert.notEqual(standalone['private'], true);
        assert.equal(
            requireObject(standalone['publishConfig'], 'publishConfig')['access'],
            'public',
        );
        const catalog = join(workspace, 'node_modules', cli.name, 'catalog');
        const { registry, hash: revision } = captureRegistrySnapshot(
            join(catalog, 'registry/registry.json'),
        );
        assert.equal(registry.version, cli.version);
        assert.equal(manifest['iexRegistryRevision'], revision);
        if (release) assert.equal(release['revision'], revision);
        const deps = consumerDependencies(root, registry, 'styles');
        const { config } = createConsumerWorkspace(project, 'single', deps);
        rmSync(join(project, 'iex-ui.config.json'));
        const binary = join(workspace, 'node_modules/.bin/iex-ui');
        assert.equal(run(project, binary, ['--version']), cli.version);
        run(project, binary, ['init', '--preset', 'graphite']);
        run(project, binary, ['add', '@iex-ui/button', '--save-base']);
        assertInstalledPayload(catalog, project, config, registry, ['styles', 'button']);
        assert.deepEqual(readdirSync(join(project, config.aliases.components)), ['button']);
        const tools = verifyAssistant(project, workspace, catalog, cli.version);
        verifySchema(consumer, project, catalog);
        for (const pkg of [cli, schema]) {
            assert.equal(archiveInputs(join(directory, pkg.archive)).sha256, pkg.sha256);
        }
        const items = document(join(project, 'iex-ui.lock.json'))['items'];
        const report = { status: 'passed', ...cli, revision, schema, items, tools };
        if (values.report) recordVerification(values.report, report);
        process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    } finally {
        rmSync(temporary, { recursive: true, force: true });
    }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main();
}
