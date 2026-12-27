// @ts-check
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { exportRegistry } from './export-registry.mjs';
import { requireObject } from './generation.mjs';
import { consumerSnapshot } from './verify-archive.mjs';
import {
    assertInstalledPayload,
    captureRegistrySnapshot,
    consumerDependencies,
    createConsumerWorkspace,
    installBuildHarness,
    publicRegistryEntrypoints,
} from './verify-consumers.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const execute = promisify(execFile);
const { values } = parseArgs({ options: { client: { type: 'string' } } });
const client = values.client;
if (!client || !/^[a-z0-9][a-z0-9._-]*@\d+\.\d+\.\d+$/u.test(client)) {
    throw new Error('Pass --client <package>@<exact-version> for a trusted registry CLI.');
}
const families = ['button', 'dialog', 'select'];

/**
 * Run each command asynchronously so the local registry can answer requests while the client
 * waits for the item and its dependencies. Keep the project isolated from publisher modules.
 * @param {string} cwd Temporary Angular application.
 * @param {string} command A Node executable or package manager.
 * @param {string[]} args Arguments passed without shell interpolation.
 * @returns {Promise<string>} Captured output from the completed command.
 */
async function run(cwd, command, args) {
    const result = await execute(command, args, {
        cwd,
        env: {
            ...process.env,
            CI: 'true',
            NODE_PATH: '',
            NG_CLI_ANALYTICS: 'false',
            NG_BUILD_MAX_WORKERS: '2',
            npm_config_ignore_scripts: 'true',
            npm_config_audit: 'false',
            npm_config_fund: 'false',
        },
        timeout: 300_000,
        maxBuffer: 8 * 1024 * 1024,
        encoding: 'utf8',
    });
    return result.stdout;
}

/**
 * Serve only the in-memory item responses on an ephemeral loopback port. Unknown URLs
 * cannot reach local files, even if the consumer sends an encoded path.
 * @param {string} directory Fresh static export containing the r directory.
 * @param {(pattern: string) => Promise<void>} verify Checks that need the server.
 * @returns {Promise<void>} Resolves after closing the listener and all connections.
 */
async function withRegistry(directory, verify) {
    const catalog = join(directory, 'r');
    /** @type {Map<string, Buffer>} */
    const items = new Map();
    for (const name of readdirSync(catalog)) {
        if (name.endsWith('.json')) {
            items.set('/r/' + name, readFileSync(join(catalog, name)));
        }
    }
    const server = createServer((request, response) => {
        const item = items.get(request.url ?? '');
        if (request.method !== 'GET' || !item) {
            response.writeHead(404).end();
            return;
        }
        response.writeHead(200, { 'content-type': 'application/json' }).end(item);
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
        const address = server.address();
        assert.ok(address && typeof address === 'object');
        await verify(`http://127.0.0.1:${address.port}/r/{name}.json`);
    } finally {
        const closed = once(server, 'close');
        server.close();
        server.closeAllConnections();
        await closed;
    }
}

/**
 * Compare the external client's source tree with a native install before migration. Repeating the
 * update preview after adoption must keep every source file at its saved baseline.
 * @param {string} directory New temporary root for the export and both consumers.
 * @param {string} packageSpec Versioned client selected explicitly by the test operator.
 * @returns {Promise<void>} Completes after Angular compiles all installed entry points.
 */
async function verifyRegistryClient(directory, packageSpec) {
    const { registry } = captureRegistrySnapshot(join(root, 'registry/registry.json'));
    const dependencies = consumerDependencies(root, registry, 'styles');
    const native = join(directory, 'native');
    const application = join(directory, 'application');
    const catalog = join(directory, 'catalog');
    const cli = join(root, 'packages/cli/dist/index.js');
    const exported = exportRegistry(root, catalog);
    createConsumerWorkspace(native, 'single', dependencies);
    // Keep exact pins for the native reference. Match ng new in the external client project so
    // npm can resolve all framework peers together when installing the registry's ranges.
    for (const section of [dependencies.dependencies, dependencies.devDependencies]) {
        for (const [name, version] of Object.entries(section)) {
            if (name.startsWith('@angular/')) {
                section[name] = '^' + version;
            }
        }
    }
    const { app, config } = createConsumerWorkspace(application, 'single', dependencies);
    await run(native, process.execPath, [cli, 'init']);
    await run(native, process.execPath, [cli, 'add', ...families]);
    await run(application, process.execPath, [cli, 'init']);
    /**
     * Check the pinned application's advisory before taking the full external install
     * path with a fresh ng new dependency layout.
     * @param {string} pattern Temporary static item endpoint.
     * @returns {Promise<void>} Resolves after the CLI finishes installing all three families.
     */
    async function install(pattern) {
        const review = [cli, 'registry', 'connect', pattern, '--json'];
        const pinned = await run(native, process.execPath, review);
        assert.equal(requireObject(JSON.parse(pinned), 'native preview')['discoveryOnly'], true);
        const applied = await run(application, process.execPath, [...review, '--apply']);
        assert.equal(requireObject(JSON.parse(applied), 'registry setup')['discoveryOnly'], false);
        const addresses = families.map((name) => '@iex-ui/' + name);
        const before = consumerSnapshot(application);
        await run(application, 'pnpm', ['dlx', packageSpec, 'view', addresses[0]]);
        await run(application, 'pnpm', ['dlx', packageSpec, 'add', ...addresses, '--dry-run']);
        assert.deepEqual(consumerSnapshot(application), before, 'Registry preview changed files.');
        await run(application, 'pnpm', ['dlx', packageSpec, 'add', ...addresses, '--yes']);
    }

    await withRegistry(catalog, install);
    const expected = consumerSnapshot(join(native, config.aliases.ui));
    const installed = join(application, config.aliases.ui);
    assert.deepEqual(consumerSnapshot(installed), expected, 'Static and native sources differ.');
    await run(application, process.execPath, [cli, 'migrate', ...families, '--save-base']);
    assert.deepEqual(consumerSnapshot(installed), expected, 'Migration changed the copied files.');
    const names = [...families, 'styles'];
    assertInstalledPayload(root, application, config, registry, names);
    const preview = await run(application, process.execPath, [cli, 'update', '--dry-run']);
    const lines = preview.trim().split(/\r?\n/u);
    assert.equal(lines.length, expected.size);
    for (const line of lines) {
        assert.match(line, /^unchanged /u);
    }
    installBuildHarness(application, app, publicRegistryEntrypoints(registry, names));
    await run(application, process.execPath, [
        'node_modules/@angular/cli/bin/ng.js',
        'build',
        app.name,
        '--configuration',
        'production',
    ]);
    process.stdout.write(
        JSON.stringify({
            client: packageSpec,
            families,
            exported,
            files: expected.size,
            status: 'passed',
        }) + '\n',
    );
}

const directory = mkdtempSync(join(tmpdir(), 'iex-registry-client-'));
try {
    await verifyRegistryClient(directory, client);
} finally {
    rmSync(directory, { recursive: true, force: true });
}
