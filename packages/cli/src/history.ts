import { spawnSync } from 'node:child_process';
import {
    existsSync,
    lstatSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { DEFAULT_IMPORT_PREFIX } from '@iexexchanger/iex-ui-schema';
import type { CliContext, CommandOptions } from './commands.js';
import {
    assertRealPathInsideDirectory,
    assertSafeRelativePath,
    plannedFileMode,
    readJsonFile,
    relativePosix,
    snapshotFile,
    writeFilesAtomically,
    type AtomicWrite,
    type FileSnapshot,
} from './fs.js';
import {
    formatFileDiff,
    hashContents,
    readInstallManifest,
    type InstallManifest,
    type PlannedFile,
} from './installation.js';
import { requireJsonObject, requireNonEmptyString, requireStringRecord } from './json.js';
import { loadConfig } from './registry.js';
import { applicationTypeScriptPaths } from './setup.js';

const backupPath = '.iex-ui/rollback.json';
const releasePath = '.iex-ui/release.json';

/**
 * Resolves review metadata and inverse patch targets without following linked paths. This prevents
 * a moved destination from redirecting a later restore into a different file.
 */
function localFile(cwd: string, path: string): string {
    assertSafeRelativePath(path, 'history file');
    const target = join(realpathSync(cwd), path);
    if (
        assertRealPathInsideDirectory(cwd, join(cwd, path)) !== target ||
        (existsSync(target) && !lstatSync(target).isFile())
    ) {
        throw new Error('Expected a regular project file: ' + path);
    }
    return target;
}

/**
 * Stores only the incoming publisher bytes under their validated baseline hash. Local edits,
 * including clean merge results, must never become the next three-way ancestor.
 */
export function saveBases(cwd: string, files: readonly PlannedFile[]): AtomicWrite[] {
    const bases = new Map<string, AtomicWrite>();
    for (const { operation } of files) {
        const digest = hashContents(operation.contents);
        const targetPath = localFile(cwd, '.iex-ui/bases/' + digest);
        if (existsSync(targetPath)) {
            if (hashContents(readFileSync(targetPath)) !== digest) {
                throw new Error('Stored merge base was modified: ' + digest);
            }
        } else {
            bases.set(digest, { targetPath, contents: operation.contents, mode: 0o600 });
        }
    }
    return [...bases.values()];
}

/**
 * Uses Git's three-way file merge in a private temporary directory. A deleted file, unavailable
 * ancestor, binary input or overlapping edit stays a conflict. Never write conflict markers.
 *
 * @returns A reviewable merged result keyed by the original destination.
 */
export function previewMerges(
    context: CliContext,
    files: readonly PlannedFile[],
): Map<string, Buffer> {
    const baseline = readInstallManifest(context.cwd);
    const results = new Map<string, Buffer>();
    for (const { path, operation, action } of files) {
        if (action !== 'conflict') continue;
        const expected = baseline?.files[path]?.hash;
        if (!expected || !operation.exists)
            throw new Error('Merge conflict without ancestor or local file: ' + path);
        const ancestor = localFile(context.cwd, '.iex-ui/bases/' + expected);
        if (!existsSync(ancestor) || hashContents(readFileSync(ancestor)) !== expected) {
            throw new Error('Merge conflict without a verified base: ' + path);
        }
        const local = readFileSync(operation.writePath);
        const directory = mkdtempSync(join(tmpdir(), 'iex-merge-'));
        try {
            writeFileSync(join(directory, 'local'), local);
            writeFileSync(join(directory, 'incoming'), operation.contents);
            const result = spawnSync('git', ['merge-file', '-p', 'local', ancestor, 'incoming'], {
                cwd: directory,
                maxBuffer: 16 * 1024 * 1024,
            });
            if (result.error) throw result.error;
            if (result.status !== 0) {
                throw new Error('Merge conflict: ' + path + '. No project files were written.');
            }
            results.set(path, result.stdout);
            context.stdout(
                formatFileDiff(path, local.toString('utf8'), result.stdout.toString('utf8')),
            );
        } finally {
            rmSync(directory, { recursive: true, force: true });
        }
    }
    return results;
}

/**
 * Records version identifiers separately from source checksums. A failed package lookup is a
 * missing version rather than an invitation to resolve the dependency against the CLI's own tree.
 */
function environment(cwd: string): Record<string, string | null> {
    const result: Record<string, string | null> = { node: process.versions.node };
    for (const name of [
        'typescript',
        '@angular/core',
        '@angular/cli',
        '@angular/compiler',
        'tailwindcss',
    ]) {
        const path = join(cwd, 'node_modules', name, 'package.json');
        const version = existsSync(path)
            ? requireJsonObject(readJsonFile(path), name)['version']
            : null;
        result[name] = typeof version === 'string' ? version : null;
    }
    const pkg = requireJsonObject(readJsonFile(localFile(cwd, 'package.json')), 'consumer package');
    const manager = pkg['packageManager'];
    result['packageManager'] = typeof manager === 'string' ? manager : null;
    for (const lock of [
        'pnpm-lock.yaml',
        'package-lock.json',
        'yarn.lock',
        'bun.lock',
        'bun.lockb',
    ]) {
        const path = localFile(cwd, lock);
        if (existsSync(path)) result[lock] = hashContents(readFileSync(path));
    }
    return result;
}

/**
 * Captures a reproducible fingerprint of all managed source revisions in path order. The active
 * profile contributes its digest only, so customer fonts and palette values never enter reports.
 * Record a custom import root without changing the fingerprint of existing default projects.
 */
function releaseMetadata(cwd: string, manifest: InstallManifest): Record<string, unknown> {
    const config = loadConfig(cwd);
    const profile = localFile(cwd, 'iex-profile.json');
    const hashes = new Map(Object.entries(manifest.files));
    const baseline = [...hashes.keys()].sort().map((path) => [path, hashes.get(path)?.hash]);
    return {
        schemaVersion: 1,
        registry: {
            name: manifest.registry,
            version: manifest.version,
            revision: manifest.revision,
        },
        sourceRevision: hashContents(JSON.stringify(baseline)),
        files: Object.fromEntries(baseline),
        profile: {
            style: config.style,
            ...(config.importPrefix && config.importPrefix !== DEFAULT_IMPORT_PREFIX
                ? { importPrefix: config.importPrefix }
                : {}),
            icons: config.icons ?? 'lucide',
            naturalDates: config.naturalDates ?? true,
            digest: existsSync(profile) ? hashContents(readFileSync(profile)) : null,
        },
        environment: environment(cwd),
    };
}

/**
 * Checks that the file index still matches the recorded source revision before reporting
 * drift or approving a replacement release. A later schema must be read by a compatible CLI.
 * @param path Canonical project-local release metadata file.
 * @returns The validated index and its enclosing release metadata.
 */
function readRelease(path: string): {
    record: Record<string, unknown>;
    files: Record<string, string>;
} {
    const record = requireJsonObject(readJsonFile(path), 'release');
    if (record['schemaVersion'] !== 1) throw new Error('Unknown release schema.');
    const files = requireStringRecord(record['files'], 'recorded files');
    const baseline = Object.keys(files)
        .sort()
        .map((name) => {
            assertSafeRelativePath(name, 'release file');
            return [name, files[name]];
        });
    if (hashContents(JSON.stringify(baseline)) !== record['sourceRevision']) {
        throw new Error('The release file index does not match its recorded revision.');
    }
    return { record, files };
}

/**
 * Checks existing history even on dry runs. Retain the reviewed bytes until commit so two
 * overlapping operations cannot silently replace each other's release or rollback journal.
 * @param cwd Consumer workspace root.
 * @param options Only explicitly requested history files are considered.
 * @returns Preconditions for the atomic transaction.
 */
export function reviewHistory(cwd: string, options: CommandOptions): Map<string, FileSnapshot> {
    const reviewed = new Map<string, FileSnapshot>();
    if (options.release) {
        const path = localFile(cwd, releasePath);
        const current = snapshotFile(path);
        if (current) readRelease(path);
        reviewed.set(path, current);
    }
    if (options.backup) {
        const path = localFile(cwd, backupPath);
        const current = snapshotFile(path);
        if (current) readBackup(path);
        reviewed.set(path, current);
    }
    return reviewed;
}

/**
 * Stages the approved release together with the matching lockfile and generated sources.
 * A failed update leaves the previous release available for comparison.
 */
export function releaseRecord(cwd: string, manifest: InstallManifest): AtomicWrite {
    return {
        targetPath: localFile(cwd, releasePath),
        contents: JSON.stringify(releaseMetadata(cwd, manifest), null, 2) + '\n',
        mode: 0o600,
    };
}

/**
 * Compares the approved release with the current installation without writing a new baseline.
 * Environment drift is separate from local edits or missing source files.
 */
export function reportRelease(context: CliContext, options: CommandOptions): void {
    const installed = readInstallManifest(context.cwd);
    if (!installed) throw new Error('Install components before comparing a release.');
    const path = localFile(context.cwd, releasePath);
    if (!existsSync(path)) throw new Error('Record the first release with --release.');
    const { record, files } = readRelease(path);
    const changed: string[] = [];
    for (const path of new Set([...Object.keys(files), ...Object.keys(installed.files)])) {
        const target = localFile(context.cwd, path);
        if (
            !Object.hasOwn(installed.files, path) ||
            !existsSync(target) ||
            hashContents(readFileSync(target)) !== files[path]
        )
            changed.push(path);
    }
    const current = releaseMetadata(context.cwd, installed);
    const report = {
        changed,
        sourceRevision: current['sourceRevision'],
        registry: current['registry'],
        registryChanged: !isDeepStrictEqual(current['registry'], record['registry']),
        baselineChanged: current['sourceRevision'] !== record['sourceRevision'],
        profileChanged: !isDeepStrictEqual(record['profile'], current['profile']),
        environment: current['environment'],
        environmentChanged: !isDeepStrictEqual(record['environment'], current['environment']),
    };
    context.stdout(JSON.stringify(report, null, options.json ? 0 : 2));
}

/**
 * Detects accidental changes to the inverse patch during preflight and before applying it. The digest
 * travels with the local journal, so callers must still treat that journal as private data.
 */
function readBackup(path: string): readonly unknown[] {
    const record = requireJsonObject(readJsonFile(path), 'update history');
    const entries = record['files'];
    if (
        record['schemaVersion'] !== 1 ||
        !Array.isArray(entries) ||
        !entries.length ||
        hashContents(JSON.stringify(entries)) !== record['checksum']
    ) {
        throw new Error('Invalid or modified update history.');
    }
    return entries;
}

/**
 * Snapshots one completed update's inverse, including dependency and lockfile edits. Opaque
 * publisher bases are reusable caches and intentionally outlive an update. Track the expected
 * post-update permissions on POSIX so rollback also respects a subsequent chmod.
 */
export function backupUpdate(cwd: string, writes: readonly AtomicWrite[]): AtomicWrite {
    const journal = localFile(cwd, backupPath);
    const files = writes.map((write) => {
        const path = relativePosix(realpathSync(cwd), write.targetPath);
        const absolute = localFile(cwd, path);
        return {
            path,
            after: hashContents(write.contents),
            ...(process.platform === 'win32' ? {} : { afterMode: plannedFileMode(write) }),
            before: existsSync(absolute) ? readFileSync(absolute).toString('base64') : null,
            mode: existsSync(absolute) ? statSync(absolute).mode & 0o777 : null,
        };
    });
    const checksum = hashContents(JSON.stringify(files));
    return {
        targetPath: journal,
        contents: JSON.stringify({ schemaVersion: 1, files, checksum }) + '\n',
        mode: 0o600,
    };
}

/**
 * Validates checksums and available POSIX modes before restoring any file. Older journals
 * lack permission metadata and retain the original content-only check. A new file can be
 * removed only when the current installation still owns its path and contents. For a path
 * configuration update, verify the build still selects the same file before restoring it.
 */
export function rollbackUpdate(context: CliContext, options: CommandOptions): void {
    const { cwd } = context;
    const journal = localFile(cwd, backupPath);
    const installed = readInstallManifest(cwd);
    if (!installed || !existsSync(journal))
        throw new Error('No saved update available for rollback.');
    const reviewed = new Map<string, FileSnapshot>([[journal, snapshotFile(journal)]]);
    const entries = readBackup(journal);
    const writes: AtomicWrite[] = [];
    const removals: string[] = [journal];
    const allowed = new Set([
        ...Object.keys(installed.files),
        'iex-ui.lock.json',
        'package.json',
        releasePath,
    ]);
    let buildPaths: Set<string> | undefined;
    for (const entry of entries) {
        const file = requireJsonObject(entry, 'rollback file');
        const path = requireNonEmptyString(file['path'], 'rollback path');
        if (!allowed.delete(path)) {
            const root = realpathSync(cwd);
            buildPaths ??= new Set(
                applicationTypeScriptPaths(cwd, options.project).map((target) =>
                    relativePosix(root, target),
                ),
            );
            // Prefix updates can extend existing build settings but never create or remove them.
            if (typeof file['before'] !== 'string' || !buildPaths.delete(path)) {
                throw new Error('Untracked or duplicate rollback path: ' + path);
            }
        }
        const targetPath = localFile(cwd, path);
        const afterMode = file['afterMode'];
        const snapshot = snapshotFile(targetPath);
        if (
            !snapshot ||
            (afterMode !== undefined && afterMode !== snapshot.mode) ||
            hashContents(snapshot.contents) !== file['after']
        ) {
            throw new Error('Rollback conflict: ' + path + ' changed since the update.');
        }
        reviewed.set(targetPath, snapshot);
        const before = file['before'];
        const mode = file['mode'];
        if (
            before === null &&
            mode === null &&
            path !== 'package.json' &&
            path !== 'iex-ui.lock.json'
        ) {
            removals.push(targetPath);
            context.stdout('remove ' + path);
        } else if (
            typeof before === 'string' &&
            typeof mode === 'number' &&
            Number.isInteger(mode) &&
            mode >= 0 &&
            mode <= 0o777 &&
            Buffer.from(before, 'base64').toString('base64') === before
        ) {
            writes.push({ targetPath, contents: Buffer.from(before, 'base64'), mode });
            context.stdout('restore ' + path);
        } else {
            throw new Error('Invalid prior content for ' + path);
        }
    }
    if (options.apply && !options.dryRun) writeFilesAtomically(writes, removals, reviewed);
}
