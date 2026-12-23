import {
    existsSync,
    lstatSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    renameSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { asIexUiRegistry, type IexUiRegistry } from '@iexexchanger/iex-ui-schema';

import type { CliContext, CommandOptions } from './commands.js';
import { isDependencyRange, isRegistryVersion } from './compatibility.js';
import { assertRealPathInsideDirectory, relativePosix } from './fs.js';
import { checkLocalRegistry } from './inspect.js';
import { hashContents } from './installation.js';
import { requireJsonObject, requireStringRecord } from './json.js';
import {
    REGISTRY_NAMESPACE,
    assertRegistryItemHash,
    loadConfig,
    loadRegistry,
    registryContentHash,
} from './registry.js';
import { assertAcyclicRegistry } from './registry-graph.js';

const itemSuffix = 'registry/items/{name}.json';
const maxFileBytes = 4 * 1024 * 1024;
const maxSnapshotBytes = 64 * 1024 * 1024;

/**
 * A null root selects the CLI's checkout. Only an explicit HTTPS source can supply a snapshot.
 * A version after the second @ must match the selected manifest.
 */
interface RegistrySource {
    readonly namespace: string;
    readonly version: string | undefined;
    readonly root: URL | null;
}

/**
 * The built-in relative template identifies the catalog in the CLI checkout. Never resolve a
 * consumer-supplied path against the application directory. Other sources must use HTTPS.
 * @param cwd Application root containing iex-ui.config.json.
 * @param selector Source selector such as @team or @team@1.2.3.
 */
function resolveSource(cwd: string, selector: string): RegistrySource {
    const [, namespace, version] = /^(@[\w-]+)(?:@([^@]+))?$/.exec(selector) ?? [];
    if (!namespace || (version && !isRegistryVersion(version))) {
        throw new Error('Expected @namespace or @namespace@version.');
    }
    const pattern = loadConfig(cwd).registries[namespace];
    if (namespace === REGISTRY_NAMESPACE && pattern === './' + itemSuffix) {
        return { namespace, version, root: null };
    }
    if (!pattern) {
        throw new Error('Unknown registry namespace ' + namespace);
    }
    if (!pattern.startsWith('https://') || !pattern.endsWith('/' + itemSuffix)) {
        throw new Error('Expected a public HTTPS registry ending in /' + itemSuffix);
    }
    const root = new URL(pattern.slice(0, -itemSuffix.length));
    if (root.username || root.password || root.search || root.hash) {
        throw new Error(
            'Registry URL must be public and contain no credentials, query or fragment.',
        );
    }
    return { namespace, version, root };
}

/**
 * Reads one text resource without following redirects or sending browser credentials. Enforce the
 * size limit on the decompressed stream.
 * @param root Fixed publication root.
 * @param path Validated relative path.
 * @param signal Cancels the batch if another request fails.
 * @returns Original bytes with whitespace and line endings intact.
 */
async function readResource(root: URL, path: string, signal?: AbortSignal): Promise<Buffer> {
    const timeout = AbortSignal.timeout(20_000);
    const response = await fetch(new URL(path, root), {
        redirect: 'error',
        credentials: 'omit',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!response.ok || !response.body) {
        await response.body?.cancel();
        throw new Error('Registry ' + path + ': HTTP ' + response.status);
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    try {
        while (true) {
            const part = await reader.read();
            if (part.done) break;
            length += part.value.byteLength;
            if (length > maxFileBytes) {
                await reader.cancel();
                throw new Error('Registry resource exceeds 4 MiB: ' + path);
            }
            chunks.push(part.value);
        }
    } finally {
        reader.releaseLock();
    }
    return Buffer.concat(chunks, length);
}

/**
 * Checks the catalog and its dependency graph before the CLI lists or downloads items.
 * @param registry Manifest from the selected source.
 * @param fileCount Distinct files, counting paths shared by several items only once.
 * @throws If the manifest cannot describe a complete snapshot.
 */
function validateCatalog(registry: IexUiRegistry, fileCount: number): void {
    const names = new Set(registry.items.map((item) => item.name));
    if (names.size !== registry.items.length || names.size === 0 || names.size > 1024) {
        throw new Error('Expected 1–1024 distinct registry items.');
    }
    for (const item of registry.items) {
        if (!/^[a-z0-9][a-z0-9-]*$/.test(item.name)) {
            throw new Error('Invalid item name: ' + item.name);
        }
        const hash = item.meta?.['contentHash'];
        if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) {
            throw new Error('Expected SHA-256 contentHash for ' + item.name);
        }
        for (const dependency of item.registryDependencies) {
            if (!names.has(dependency))
                throw new Error('Unknown registry dependency ' + dependency);
        }
        for (const file of item.files) {
            if (
                file.path !== 'packages/ui/' + file.target ||
                !file.target.split('/').every((part) => /^[\w-][\w.-]*$/.test(part))
            ) {
                throw new Error(
                    'Expected a matching packages/ui/ source and target for ' + item.name,
                );
            }
        }
    }
    if (fileCount > 4096) throw new Error('Registry contains more than 4096 files.');
    assertAcyclicRegistry(registry.items);
}

/**
 * Fetches shared files once with at most four concurrent requests. Count each source once toward
 * the total size limit.
 * @param root Base URL for the selected HTTPS catalog.
 * @param registry Validated manifest with checksums for each item.
 * @param paths Unique source paths relative to the catalog root.
 * @returns File map after every item's hash has been verified.
 */
async function readVerifiedFiles(
    root: URL,
    registry: IexUiRegistry,
    paths: ReadonlySet<string>,
): Promise<Map<string, Buffer>> {
    const files = new Map<string, Buffer>();
    const requests = new AbortController();
    const pending = paths.values();
    let bytes = 0;

    /**
     * Read the next path from the shared iterator when the previous request finishes.
     */
    async function consume(): Promise<void> {
        for (const path of pending) {
            const content = await readResource(root, path, requests.signal);
            bytes += content.length;
            if (bytes > maxSnapshotBytes) throw new Error('Registry exceeds 64 MiB.');
            files.set(path, content);
        }
    }

    try {
        await Promise.all(Array.from({ length: Math.min(paths.size, 4) }, consume));
    } finally {
        requests.abort();
    }
    for (const item of registry.items) {
        assertRegistryItemHash(item, files);
    }
    return files;
}

/**
 * Builds a local catalog from a validated manifest. Copy only package version data from the remote
 * package.json, excluding scripts and binaries. Check required ranges before downloading sources.
 * @param root Base URL for the selected HTTPS catalog.
 * @param registry Manifest to compare with the package name, version, and peer dependencies.
 * @returns Files for loadRegistry and dependency resolution.
 */
async function snapshotMetadata(
    root: URL,
    registry: IexUiRegistry,
): Promise<Map<string, Buffer>> {
    const data = await readResource(root, 'package.json');
    const manifest = requireJsonObject(JSON.parse(data.toString('utf8')), 'package.json');
    if (manifest['name'] !== registry.name || manifest['version'] !== registry.version) {
        throw new Error('Registry and package name or version mismatch.');
    }
    const peers = requireStringRecord(manifest['peerDependencies'] ?? {}, 'peerDependencies');
    const tools = requireStringRecord(manifest['devDependencies'] ?? {}, 'devDependencies');
    const compatibility: Record<string, string> = {};
    for (const [name, range] of Object.entries(tools)) {
        if (name !== 'typescript' && name !== 'rxjs' && !name.startsWith('@angular/')) continue;
        if (!isDependencyRange(range)) {
            throw new Error('Invalid compatibility range for ' + name);
        }
        compatibility[name] = range;
    }
    for (const item of registry.items) {
        for (const dependency of item.dependencies) {
            if (!isDependencyRange(peers[dependency])) {
                throw new Error('Missing or invalid peer dependency range for ' + dependency);
            }
        }
    }
    const files = new Map<string, Buffer>();

    /**
     * Use a consistent JSON representation to compare repeat downloads.
     */
    function add(path: string, value: unknown): void {
        files.set(path, Buffer.from(JSON.stringify(value, null, 2) + '\n'));
    }
    add('package.json', {
        name: registry.name,
        version: registry.version,
        private: true,
        peerDependencies: peers,
        ...(Object.keys(compatibility).length ? { devDependencies: compatibility } : {}),
    });
    add('registry/registry.json', registry);
    add('registry/index.json', registry.items);
    for (const item of registry.items) {
        add('registry/items/' + item.name + '.json', item);
    }
    return files;
}

/**
 * Verifies an existing snapshot without overwriting local files, or publishes a fully staged
 * directory with one rename.
 * @returns True if this revision needs a new snapshot.
 */
function publishSnapshot(
    cwd: string,
    path: string,
    files: ReadonlyMap<string, Buffer>,
    dryRun: boolean,
): boolean {
    const target = assertRealPathInsideDirectory(cwd, path);
    if (target !== join(realpathSync(cwd), relativePosix(cwd, path))) {
        throw new Error('Registry snapshot path must not contain symbolic links.');
    }
    if (existsSync(target)) {
        for (const [name, bytes] of files) {
            const file = join(target, name);
            if (
                assertRealPathInsideDirectory(target, file) !== file ||
                !existsSync(file) ||
                !lstatSync(file).isFile() ||
                !readFileSync(file).equals(bytes)
            ) {
                throw new Error('Local snapshot differs from registry: ' + name);
            }
        }
        return false;
    }
    if (dryRun) return true;
    const parent = dirname(target);
    mkdirSync(parent, { recursive: true });
    const staging = mkdtempSync(join(parent, '.pending-'));
    try {
        for (const [name, bytes] of files) {
            const file = join(staging, name);
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(file, bytes, { flag: 'wx' });
        }
        renameSync(staging, target);
    } catch (error) {
        rmSync(staging, { recursive: true, force: true });
        throw error;
    }
    return true;
}

/**
 * Checks the actual files for a local catalog and the manifest for HTTPS sources. Fetch verifies
 * a remote snapshot without running the downloaded code or changing installed components.
 * @param context Local project and CLI output streams.
 * @param values Action and source name with an optional version.
 * @param options Output format and dry run settings.
 * @returns Zero on success. The CLI entry point handles errors.
 */
export async function runRegistrySource(
    context: CliContext,
    values: readonly string[],
    options: CommandOptions,
): Promise<number> {
    const [action, selector] = values;
    if (
        values.length !== 2 ||
        !selector ||
        !action ||
        !['list', 'health', 'fetch'].includes(action)
    ) {
        throw new Error('Use registry list|health|fetch @namespace[@version].');
    }
    const source = resolveSource(context.cwd, selector);
    let registry: IexUiRegistry;
    if (source.root === null) {
        registry = loadRegistry(context.rootDir).registry;
    } else {
        const data = await readResource(source.root, 'registry/registry.json');
        registry = asIexUiRegistry(JSON.parse(data.toString('utf8')));
    }
    if (
        !isRegistryVersion(registry.version) ||
        (source.version && source.version !== registry.version)
    ) {
        throw new Error('Unexpected registry version ' + registry.version);
    }
    const paths = new Set(registry.items.flatMap((item) => item.files.map((file) => file.path)));
    // Local health reports collect all issues, including cycles, in a single response.
    const checkCheckout = source.root === null && action === 'health';
    if (!checkCheckout) validateCatalog(registry, paths.size);
    const revision = hashContents(JSON.stringify(registry));
    const summary = {
        namespace: source.namespace,
        name: registry.name,
        version: registry.version,
        revision,
        files: paths.size,
        items: registry.items.length,
    };

    /**
     * Print one structured response in the same format as local diagnostics.
     */
    function report(payload: object): void {
        context.stdout(JSON.stringify({ ...summary, ...payload }, null, options.json ? 0 : 2));
    }

    if (checkCheckout) {
        const result = checkLocalRegistry(context, registry);
        report({ scope: 'checkout', ...result });
        return result.healthy ? 0 : 1;
    }
    if (action === 'list') {
        report({ names: registry.items.map((item) => item.name) });
    } else if (action === 'health') {
        report({ healthy: true, checked: registry.items.length, scope: 'manifest' });
    } else {
        if (source.root === null) {
            throw new Error('The local registry is already available. Use registry health to check it.');
        }
        const metadata = await snapshotMetadata(source.root, registry);
        const files = await readVerifiedFiles(source.root, registry, paths);
        for (const [name, bytes] of metadata) files.set(name, bytes);
        const path = join(
            context.cwd,
            '.iex-ui/registries',
            source.namespace.slice(1),
            registry.version,
            revision,
        );
        const changed = publishSnapshot(context.cwd, path, files, options.dryRun);
        report({
            changed,
            pin: snapshotPin(files),
            directory: relativePosix(context.cwd, path),
            dryRun: options.dryRun,
            verifiedItems: registry.items.length,
        });
    }
    return 0;
}

/**
 * Pins the exact bytes of the publisher metadata, generated indexes, package ranges and source
 * files. Separate content hashes avoid ambiguous boundaries when files contain zero bytes.
 */
function snapshotPin(files: ReadonlyMap<string, Buffer>): string {
    return registryContentHash(
        [...files.keys()].sort().map((path) => ({
            path,
            content: hashContents(files.get(path) ?? ''),
        })),
    );
}

/**
 * Revalidates a previously fetched release before allowing the ordinary installer to use it.
 * The caller supplies the reviewed digest separately from the on-disk manifest.
 *
 * @param cwd Consumer working directory.
 * @param directory Exact relative path reported by registry fetch.
 * @param pin Reviewed package and content digest printed at fetch time.
 * @throws When any file, directory, version, digest or dependency graph differs.
 */
export function verifySnapshot(cwd: string, directory: string, pin: string): string {
    const match = /^\.iex-ui\/registries\/[\w-]+\/([\w.+-]+)\/([a-f0-9]{64})$/u.exec(directory);
    if (!match || !match[1] || !isRegistryVersion(match[1]) || !/^[a-f0-9]{64}$/u.test(pin)) {
        throw new Error('Expected an exact registry fetch directory and SHA-256 pin.');
    }
    const root = assertRealPathInsideDirectory(cwd, join(cwd, directory));
    if (root !== join(realpathSync(cwd), directory)) {
        throw new Error('Snapshot directories must not contain symbolic links.');
    }
    const files = new Map<string, Buffer>();
    let total = 0;
    /**
     * Inspect only regular files within this immutable snapshot. Use the same per-resource limit
     * as the original fetch and keep local parsing bounded.
     */
    function read(path: string): Buffer {
        const absolute = join(root, path);
        const stat = lstatSync(absolute);
        if (
            !stat.isFile() ||
            assertRealPathInsideDirectory(root, absolute) !== absolute ||
            stat.size > maxFileBytes
        ) {
            throw new Error('Invalid snapshot resource: ' + path);
        }
        total += stat.size;
        if (total > maxSnapshotBytes * 2) throw new Error('Snapshot exceeds the local size limit.');
        const content = readFileSync(absolute);
        files.set(path, content);
        return content;
    }
    const registry = asIexUiRegistry(JSON.parse(read('registry/registry.json').toString('utf8')));
    if (registry.version !== match[1] || hashContents(JSON.stringify(registry)) !== match[2]) {
        throw new Error('Registry version or revision differs from the snapshot path.');
    }
    const paths = new Set(registry.items.flatMap((item) => item.files.map((file) => file.path)));
    validateCatalog(registry, paths.size);
    read('package.json');
    read('registry/index.json');
    for (const path of paths) read(path);
    for (const item of registry.items) {
        read('registry/items/' + item.name + '.json');
        assertRegistryItemHash(item, files);
    }
    if (snapshotPin(files) !== pin) throw new Error('Snapshot differs from the reviewed pin.');
    return root;
}
