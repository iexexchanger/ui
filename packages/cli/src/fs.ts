import {
    chmodSync,
    existsSync,
    lstatSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    renameSync,
    rmdirSync,
    rmSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Reads a JSON file into a typed result.
 * @param path Absolute path to the file.
 * @returns The parsed value.
 */
export function readJsonFile(path: string): unknown {
    return JSON.parse(readFileSync(path, 'utf8')) as unknown;
}

/** A directory named '..cache' is valid. Only a separate '..' segment points to the parent. */
function isOutsideRelativePath(path: string): boolean {
    return path === '..' || path.startsWith(`..${sep}`) || isAbsolute(path);
}

/**
 * Checks that registry destinations stay within the project, even when a path contains parent
 * references.
 * @param cwd Consumer project root.
 * @param targetPath Proposed destination.
 */
export function assertInsideDirectory(cwd: string, targetPath: string, label = 'cwd'): void {
    const relativePath = relative(cwd, targetPath);
    const isOutside = isOutsideRelativePath(relativePath);

    if (isOutside) {
        throw new Error(`Unsafe path outside ${label}: ${targetPath}`);
    }
}

/**
 * Resolves the existing part with realpath, then appends the uncreated suffix. This catches
 * symlinked parents even when the destination does not exist yet.
 * @param path Absolute or relative path.
 * @returns Canonical path with symlinks resolved.
 */
export function resolveProjectedRealPath(path: string): string {
    let cursor = resolve(path);
    const missingSegments: string[] = [];

    while (true) {
        try {
            lstatSync(cursor);

            return resolve(realpathSync(cursor), ...missingSegments.reverse());
        } catch (error) {
            const code = error instanceof Error && 'code' in error ? String(error.code) : null;

            if (code !== 'ENOENT') {
                throw error;
            }

            const parent = dirname(cursor);

            if (parent === cursor) {
                throw error;
            }

            missingSegments.push(basename(cursor));
            cursor = parent;
        }
    }
}

/**
 * Verifies both the supplied path and its resolved target against the directory boundary.
 * @param directory Allowed directory.
 * @param targetPath Path to check.
 * @param label Boundary name for diagnostics.
 * @returns Canonical target path for file operations.
 */
export function assertRealPathInsideDirectory(
    directory: string,
    targetPath: string,
    label = 'cwd',
): string {
    assertInsideDirectory(resolve(directory), resolve(targetPath), label);

    const realDirectory = resolveProjectedRealPath(directory);
    const realTargetPath = resolveProjectedRealPath(targetPath);
    const relativePath = relative(realDirectory, realTargetPath);
    const isOutside = isOutsideRelativePath(relativePath);

    if (isOutside) {
        throw new Error(`Unsafe real path outside ${label}: ${targetPath}`);
    }

    return realTargetPath;
}

/**
 * Validates a portable registry path before calling resolve. Reject absolute paths and parent
 * references, including Windows separators.
 * @param path Path from the registry or configuration.
 * @param context Context for the error message.
 */
export function assertSafeRelativePath(path: string, context: string): void {
    if (isAbsolute(path) || path.includes('\\') || path.includes(':')) {
        throw new Error(`${context} must be a portable relative path: ${path}`);
    }

    const segments = path.split('/');
    const hasUnsafeSegment = segments.some(
        (segment) => segment.length === 0 || segment === '.' || segment === '..',
    );

    if (hasUnsafeSegment) {
        throw new Error(`${context} must not contain empty, "." or ".." segments: ${path}`);
    }
}

/**
 * Resolves a path within the project root.
 * @param cwd Project root.
 * @param parts Path segments.
 * @returns Absolute path under cwd.
 */
export function resolveInside(cwd: string, ...parts: string[]): string {
    const targetPath = resolve(cwd, ...parts);
    assertInsideDirectory(cwd, targetPath);
    return targetPath;
}

/**
 * Checks whether the path points to a regular file.
 * @param path File path.
 * @returns True for a regular file.
 */
export function isFile(path: string): boolean {
    return existsSync(path) && statSync(path).isFile();
}

/**
 * Describes one write in a file transaction.
 * @param targetPath Absolute destination.
 * @param contents Complete, validated file contents.
 * @param mode Unix permissions from the source or existing file.
 */
export interface AtomicWrite {
    readonly targetPath: string;
    readonly contents: string | Uint8Array;
    readonly mode?: number;
}

/**
 * Tracks which steps must be undone after a failed write. Removing a file only moves it
 * to a backup, so its original bytes stay available until the entire batch commits.
 */
interface PreparedAtomicWrite extends AtomicWrite {
    readonly stagePath: string;
    readonly backupPath: string;
    readonly existed: boolean;
    readonly remove: boolean;
    backupMoved: boolean;
    committed: boolean;
}

/**
 * Preserves exact reviewed bytes and permissions until commit. A missing target is represented
 * by null, so concurrent creation is distinguishable from an existing zero-byte file.
 */
export type FileSnapshot = { readonly contents: Buffer; readonly mode: number } | null;

/**
 * Captures consumer data before printing a review plan, including any local modifications.
 * @throws When the destination is a directory or a symbolic link.
 */
export function snapshotFile(path: string): FileSnapshot {
    const file = lstatSync(path, { throwIfNoEntry: false });
    if (!file) return null;
    if (!file.isFile()) throw new Error('Expected a regular file: ' + path);
    return { contents: readFileSync(path), mode: file.mode & 0o777 };
}

/**
 * Compares reviewed inputs after staging, before any rename. This catches editors that save
 * while the CLI is preparing an upgrade, including saves that keep the original file size.
 */
function checkReviewedFiles(expected: ReadonlyMap<string, FileSnapshot>): void {
    for (const [path, prior] of expected) {
        const current = snapshotFile(path);
        if (prior === null && current === null) continue;
        if (
            prior &&
            current &&
            prior.mode === current.mode &&
            prior.contents.equals(current.contents)
        )
            continue;
        throw new Error('File changed during review: ' + path + '. Run the command again.');
    }
}

/**
 * Predicts the final ordinary permission bits for the rollback journal and staging. Preserve
 * explicit modes for existing files. A newly created file must respect the process umask.
 * @param write The resolved write including its source permissions when available.
 * @returns The intended POSIX rwx bits, excluding special permission flags.
 */
export function plannedFileMode(write: AtomicWrite): number {
    const existing = lstatSync(write.targetPath, { throwIfNoEntry: false });
    if (existing && !existing.isFile()) {
        throw new Error('Expected a regular file: ' + write.targetPath);
    }
    const mode = (write.mode ?? existing?.mode ?? 0o666) & 0o777;
    return existing ? mode : mode & ~process.umask();
}

/**
 * Reserves private staging directories on each target filesystem. Existing directories,
 * symbolic links and pre-existing staging files must never be moved or discarded as backups.
 * Rename files only once all staging succeeds. On failure, restore the previous contents.
 * @param writes Writes to apply together. Read and validate the contents before calling.
 * @param removals Previously verified new files to remove during a reviewed rollback. Move each
 *   aside in the ordinary backup phase so an exception can restore it with the rest of the batch.
 * @param expected File snapshots captured by the caller before it presented the plan.
 */
export function writeFilesAtomically(
    writes: readonly AtomicWrite[],
    removals: readonly string[] = [],
    expected: ReadonlyMap<string, FileSnapshot> = new Map(),
): void {
    const changes: AtomicWrite[] = [
        ...writes,
        ...removals.map((targetPath) => ({ targetPath, contents: '' })),
    ];
    if (new Set(changes.map(({ targetPath }) => targetPath)).size !== changes.length) {
        throw new Error('Duplicate transaction destination.');
    }
    if (changes.length === 0) {
        return;
    }

    const staging = new Map<string, string>();
    const createdDirectories: string[] = [];
    const prepared: PreparedAtomicWrite[] = [];

    try {
        changes.forEach((write, index) => {
            const targetDirectory = dirname(write.targetPath);
            const missingDirectories: string[] = [];
            let cursor = targetDirectory;

            while (!existsSync(cursor)) {
                missingDirectories.push(cursor);
                const parent = dirname(cursor);

                if (parent === cursor) {
                    break;
                }

                cursor = parent;
            }

            mkdirSync(targetDirectory, { recursive: true });
            createdDirectories.push(...missingDirectories.reverse());

            const mode = plannedFileMode(write);
            let temporary = staging.get(targetDirectory);
            if (!temporary) {
                temporary = mkdtempSync(join(targetDirectory, '.iex-ui-'));
                staging.set(targetDirectory, temporary);
            }
            const stagePath = join(temporary, index + '.stage');
            const backupPath = join(temporary, index + '.backup');
            const preparedWrite: PreparedAtomicWrite = {
                ...write,
                stagePath,
                backupPath,
                existed: existsSync(write.targetPath),
                remove: index >= writes.length,
                backupMoved: false,
                committed: false,
            };

            prepared.push(preparedWrite);
            if (preparedWrite.remove) {
                if (!lstatSync(write.targetPath).isFile())
                    throw new Error('Expected a regular rollback file.');
                return;
            }
            writeFileSync(stagePath, write.contents, { flag: 'wx', mode });
            if (
                preparedWrite.existed &&
                process.platform !== 'win32' &&
                (mode & process.umask()) !== 0
            ) {
                chmodSync(stagePath, mode);
            }
        });

        checkReviewedFiles(expected);
        for (const write of prepared) {
            const current = lstatSync(write.targetPath, { throwIfNoEntry: false });
            if (write.existed ? !current?.isFile() : current !== undefined) {
                throw new Error('Transaction destination changed: ' + write.targetPath);
            }
            if (write.existed) {
                renameSync(write.targetPath, write.backupPath);
                write.backupMoved = true;
            }

            if (write.remove) continue;
            renameSync(write.stagePath, write.targetPath);
            write.committed = true;
        }

        createdDirectories.length = 0;
        for (const write of prepared) {
            if (write.backupMoved) {
                try {
                    rmSync(write.backupPath, { force: true });
                    write.backupMoved = false;
                } catch {
                    // The commit succeeded. Keep the backup if cleanup could put the target at
                    // risk.
                }
            }
        }
    } catch (error) {
        for (const write of [...prepared].reverse()) {
            if (write.committed) {
                rmSync(write.targetPath, { force: true });
            }

            if (write.backupMoved && existsSync(write.backupPath)) {
                renameSync(write.backupPath, write.targetPath);
            }

            if (!write.remove) rmSync(write.stagePath, { force: true });
        }

        throw error;
    } finally {
        for (const directory of staging.values()) {
            try {
                rmdirSync(directory);
            } catch {
                // Never remove a backup that could not be restored or cleaned up.
            }
        }
        for (const directory of [...new Set(createdDirectories)].reverse()) {
            try {
                rmdirSync(directory);
            } catch {
                // The user or another process added files to this directory.
            }
        }
    }
}

/**
 * Normalizes separators for consistent output.
 * @param path File system path.
 * @returns Path with forward slashes.
 */
export function toPosixPath(path: string): string {
    return path.split(sep).join('/');
}

/**
 * Builds a relative path with POSIX separators.
 * @param from Starting directory.
 * @param to Absolute destination.
 * @returns Relative path from the starting directory.
 */
export function relativePosix(from: string, to: string): string {
    return toPosixPath(relative(from, to));
}

/**
 * Formats a local TypeScript or CSS import. A hidden directory's leading dot still needs a
 * relative path prefix.
 * @param path Relative POSIX path from relativePosix.
 * @returns Module specifier relative to the importing file.
 */
export function formatRelativeImport(path: string): string {
    return path === '..' || path.startsWith('../') ? path : `./${path}`;
}

/**
 * Locates the library root above the compiled CLI in packages/cli/dist.
 * @param importMetaUrl The current module's import.meta.url.
 * @returns Absolute path to the library root.
 */
export function resolveRepositoryRoot(importMetaUrl: string): string {
    const cliDistDir = dirname(fileURLToPath(importMetaUrl));
    return resolve(cliDistDir, '../../..');
}

/**
 * Resolves the target project directory.
 * @param cwd Value of the CLI's cwd option.
 * @returns Absolute path.
 */
export function normalizeCwd(cwd: string): string {
    return resolve(process.cwd(), cwd);
}

/**
 * Reads a text file.
 * @param path Absolute path.
 * @returns File contents.
 */
export function readTextFile(path: string): string {
    return readFileSync(path, 'utf8');
}

/**
 * Locates the project configuration.
 * @param cwd Project root.
 * @returns Absolute path to iex-ui.config.json.
 */
export function resolveConfigPath(cwd: string): string {
    return join(cwd, 'iex-ui.config.json');
}
