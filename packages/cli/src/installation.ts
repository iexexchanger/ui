import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { IexUiConfig } from '@iexexchanger/iex-ui-schema';
import {
    assertRealPathInsideDirectory,
    assertSafeRelativePath,
    readJsonFile,
    relativePosix,
    type AtomicWrite,
} from './fs.js';
import { requireJsonObject, requireNonEmptyString, requireStringArray } from './json.js';
import { installationItem } from './optional-assets.js';
import {
    createInstallOperations,
    resolveRegistryItems,
    resolveRegistryTargetPaths,
    resolveTargetPath,
    type InstallOperation,
    type LoadedRegistry,
} from './registry.js';

/** Baseline used to detect local edits to an installed file. */
export interface InstalledFile {
    readonly item: string;
    readonly hash: string;
}

/** Records where installed components came from. Update it in the same transaction as the files. */
export interface InstallManifest {
    readonly schemaVersion: 1;
    readonly registry: string;
    readonly version: string;
    readonly revision: string;
    readonly items: readonly string[];
    readonly files: Readonly<Record<string, InstalledFile>>;
}

/** Installation protects existing files. Updates can replace unmodified originals. */
export type InstallationMode = 'add' | 'update' | 'migrate';
export type InstallationAction = 'create' | 'update' | 'unchanged' | 'preserve-local' | 'conflict';

/** Comparison result computed without writing to disk. */
export interface PlannedFile {
    readonly path: string;
    readonly action: InstallationAction;
    readonly operation: InstallOperation;
}

/** Report upstream removals separately. Never delete the consumer's files automatically. */
export interface ObsoleteInstalledFile {
    readonly path: string;
    readonly item: string;
    readonly action: 'removed-upstream';
    readonly localState: 'unchanged' | 'modified' | 'missing';
    readonly writePath: string;
}

/** Fully prepared changes for review or an atomic write. */
export interface InstallationPlan {
    readonly files: readonly PlannedFile[];
    readonly obsoleteFiles: readonly ObsoleteInstalledFile[];
    readonly manifest: InstallManifest;
    readonly manifestWrite: AtomicWrite;
}

/** Hashes text and raw bytes consistently without normalizing line endings. */
export function hashContents(contents: string | Uint8Array): string {
    return createHash('sha256').update(contents).digest('hex');
}

/** Keeps resolved paths inside the actual project directory, including paths through symlinks. */
export function manifestPath(cwd: string): string {
    return assertRealPathInsideDirectory(cwd, join(cwd, 'iex-ui.lock.json'));
}

/** Stable serialization keeps repeat installations from changing the manifest. */
export function serializeInstallManifest(manifest: InstallManifest): string {
    return `${JSON.stringify(manifest, null, 2)}\n`;
}

function requireHash(value: unknown, label: string): string {
    const hash = requireNonEmptyString(value, label);
    if (!/^[a-f0-9]{64}$/.test(hash)) {
        throw new Error(`Invalid SHA-256 baseline: ${label}`);
    }

    return hash;
}

/**
 * Keep input unknown until each field passes validation. Construct a fresh manifest so invalid
 * records surface before an update can touch project files.
 */
export function readInstallManifest(cwd: string): InstallManifest | null {
    const path = manifestPath(cwd);
    if (!existsSync(path)) {
        return null;
    }

    const value = requireJsonObject(readJsonFile(path), 'iex-ui.lock.json');
    if (value['schemaVersion'] !== 1) {
        throw new Error(
            'Unsupported iex-ui.lock.json schema. Update the CLI before changing installed files.',
        );
    }

    const items = requireStringArray(value['items'], 'iex-ui.lock.json items');
    const installedItems = new Set(items);
    const records = requireJsonObject(value['files'], 'iex-ui.lock.json files');
    const files = Object.entries(records).map(([target, record]): [string, InstalledFile] => {
        assertSafeRelativePath(target, 'installed file');
        assertRealPathInsideDirectory(cwd, join(cwd, target));

        const file = requireJsonObject(record, `installed file ${target}`);
        const item = requireNonEmptyString(file['item'], `installed file ${target}.item`);
        if (!installedItems.has(item)) {
            throw new Error(`Installed file ${target} refers to an untracked item: ${item}`);
        }

        return [target, { item, hash: requireHash(file['hash'], target) }];
    });

    return {
        schemaVersion: 1,
        registry: requireNonEmptyString(value['registry'], 'iex-ui.lock.json registry'),
        version: requireNonEmptyString(value['version'], 'iex-ui.lock.json version'),
        revision: requireHash(value['revision'], 'iex-ui.lock.json revision'),
        items: [...installedItems],
        files: Object.fromEntries(files),
    };
}

/**
 * Order matters. A match with the incoming version is safe. A missing installed file counts as a
 * local deletion. Diverging edits always conflict, even during an update.
 */
function classifyFileChange(
    current: string | null,
    incoming: string,
    baseline: string | undefined,
    mode: InstallationMode,
): InstallationAction {
    if (current === incoming) {
        return 'unchanged';
    }
    // Adopt only existing files that already match. Review even known local edits through the
    // normal diff and update flow.
    if (mode === 'migrate') {
        return 'conflict';
    }
    if (current === null) {
        return baseline === undefined ? 'create' : 'conflict';
    }
    if (incoming === baseline) {
        return 'preserve-local';
    }
    if (mode === 'update' && baseline === current) {
        return 'update';
    }

    return 'conflict';
}

/**
 * Track the configured dependency closure, including built-in control symbols when Lucide is off.
 * Advance the baseline only when the corresponding source write succeeds.
 */
export function planInstallation(
    loaded: LoadedRegistry,
    config: IexUiConfig,
    cwd: string,
    names: readonly string[],
    mode: InstallationMode,
): InstallationPlan {
    const previous = readInstallManifest(cwd);
    if (previous && previous.registry !== loaded.registry.name) {
        throw new Error('Installed registry origin differs from the requested registry.');
    }

    // An installed baseline lets status, diff, and update report an item removed upstream without
    // interrupting other checks. Reject unknown names without a baseline. Both add and migrate
    // require a current registry entry.
    const retiredItems = names.filter((name) => !loaded.itemByName.has(name));
    for (const name of retiredItems) {
        if (mode !== 'update' || !previous?.items.includes(name)) {
            throw new Error(`Unknown registry item: ${name}`);
        }
    }
    const liveNames = names.filter((name) => loaded.itemByName.has(name));
    const selectedItems = [
        ...resolveRegistryItems(loaded, liveNames, config).map((item) => item.name),
        ...retiredItems,
    ];
    const operations = createInstallOperations(
        loaded,
        config,
        cwd,
        liveNames,
        undefined,
        previous?.files,
    );
    const baselines = new Map(Object.entries(previous?.files ?? {}));
    const files = operations.map((operation): PlannedFile => {
        const path = relativePosix(cwd, operation.targetPath);
        const incoming = hashContents(operation.contents);
        const current = operation.exists ? hashContents(readFileSync(operation.writePath)) : null;
        const baseline = baselines.get(path);
        const action = classifyFileChange(current, incoming, baseline?.hash, mode);

        if (action !== 'conflict' && action !== 'preserve-local') {
            // A targeted update can visit another provider of the same file first. Reassigning
            // an unchanged file would change inventory and replace a useful rollback journal.
            const owner =
                action === 'unchanged' &&
                baseline?.hash === incoming &&
                baseline.item !== operation.itemName
                    ? loaded.itemByName.get(baseline.item)
                    : undefined;
            const stillProvided =
                owner &&
                installationItem(owner, config).files.some(
                    (file) =>
                        resolveTargetPath(cwd, config, file).targetPath === operation.targetPath,
                );
            if (!stillProvided) {
                baselines.set(path, { item: operation.itemName, hash: incoming });
            }
        }

        return { path, action, operation };
    });
    const selected = new Set(selectedItems);
    // Check all current destinations before reporting a removal. Another installed item may still
    // need the shared file.
    const remainingItems = (previous?.items ?? []).filter(
        (name) => !selected.has(name) && loaded.itemByName.has(name),
    );
    const livePaths = new Set(
        [
            ...operations.map((operation) => operation.targetPath),
            ...resolveRegistryTargetPaths(loaded, config, cwd, remainingItems),
        ].map((path) => relativePosix(cwd, path)),
    );
    const obsoleteFiles = [...baselines].flatMap(([path, baseline]): ObsoleteInstalledFile[] => {
        if (!selected.has(baseline.item) || livePaths.has(path)) {
            return [];
        }
        const writePath = assertRealPathInsideDirectory(cwd, join(cwd, path));
        const current = existsSync(writePath) ? hashContents(readFileSync(writePath)) : null;
        return [
            {
                path,
                item: baseline.item,
                action: 'removed-upstream',
                localState:
                    current === null
                        ? 'missing'
                        : current === baseline.hash
                          ? 'unchanged'
                          : 'modified',
                writePath,
            },
        ];
    });
    const manifest: InstallManifest = {
        schemaVersion: 1,
        registry: loaded.registry.name,
        version: loaded.registry.version,
        revision: hashContents(JSON.stringify(loaded.registry)),
        items: [...new Set([...(previous?.items ?? []), ...selectedItems])].sort(),
        files: Object.fromEntries(baselines),
    };

    return {
        files,
        obsoleteFiles,
        manifest,
        manifestWrite: {
            targetPath: manifestPath(cwd),
            contents: serializeInstallManifest(manifest),
        },
    };
}

interface DiffLine {
    readonly text: string;
    readonly hasNewline: boolean;
}

/** A final newline belongs to the content and does not create an extra blank line. */
function splitDiffLines(contents: string): DiffLine[] {
    if (contents.length === 0) {
        return [];
    }

    const lines = contents.split('\n');
    const endsWithNewline = contents.endsWith('\n');
    if (endsWithNewline) {
        lines.pop();
    }

    return lines.map((text, index) => ({
        text,
        hasNewline: index < lines.length - 1 || endsWithNewline,
    }));
}

function equalDiffLines(left: DiffLine | undefined, right: DiffLine | undefined): boolean {
    return (
        left !== undefined &&
        right !== undefined &&
        left.text === right.text &&
        left.hasNewline === right.hasNewline
    );
}

function renderDiffLines(lines: readonly DiffLine[], prefix: '+' | '-'): string[] {
    return lines.flatMap((line) =>
        line.hasNewline
            ? [`${prefix}${line.text}`]
            : [`${prefix}${line.text}`, '\\ No newline at end of file'],
    );
}

/**
 * Produces one diff hunk in linear time by trimming common leading and trailing lines. Preserves
 * empty file creation and missing final newlines.
 */
export function formatFileDiff(path: string, local: string, incoming: string): string {
    if (local === incoming) {
        return '';
    }

    const before = splitDiffLines(local);
    const after = splitDiffLines(incoming);
    let start = 0;
    while (equalDiffLines(before[start], after[start])) {
        start += 1;
    }

    let endBefore = before.length;
    let endAfter = after.length;
    while (
        endBefore > start &&
        endAfter > start &&
        equalDiffLines(before[endBefore - 1], after[endAfter - 1])
    ) {
        endBefore -= 1;
        endAfter -= 1;
    }

    const removed = endBefore - start;
    const added = endAfter - start;
    const beforeStart = removed === 0 ? start : start + 1;
    const afterStart = added === 0 ? start : start + 1;

    return [
        `--- local/${path}`,
        `+++ registry/${path}`,
        `@@ -${beforeStart},${removed} +${afterStart},${added} @@`,
        ...renderDiffLines(before.slice(start, endBefore), '-'),
        ...renderDiffLines(after.slice(start, endAfter), '+'),
    ].join('\n');
}
