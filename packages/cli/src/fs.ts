import {
    existsSync,
    lstatSync,
    mkdirSync,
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

interface PreparedAtomicWrite extends AtomicWrite {
    readonly stagePath: string;
    readonly backupPath: string;
    readonly existed: boolean;
    backupMoved: boolean;
    committed: boolean;
}

let transactionSequence = 0;

/**
 * Stages each prepared file beside its destination. Rename files only once all staging succeeds.
 * On failure, restore existing files and remove new ones.
 * @param writes Writes to apply together. Read and validate the contents before calling.
 */
export function writeFilesAtomically(writes: readonly AtomicWrite[]): void {
    if (writes.length === 0) {
        return;
    }

    transactionSequence += 1;
    const transactionId = `${process.pid}-${transactionSequence}`;
    const createdDirectories: string[] = [];
    const prepared: PreparedAtomicWrite[] = [];

    try {
        writes.forEach((write, index) => {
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

            const stagePath = join(targetDirectory, `.iex-ui-${transactionId}-${index}.stage`);
            const backupPath = join(targetDirectory, `.iex-ui-${transactionId}-${index}.backup`);
            const preparedWrite: PreparedAtomicWrite = {
                ...write,
                stagePath,
                backupPath,
                existed: existsSync(write.targetPath),
                backupMoved: false,
                committed: false,
            };

            prepared.push(preparedWrite);
            writeFileSync(stagePath, write.contents, {
                flag: 'wx',
                ...(write.mode === undefined ? {} : { mode: write.mode }),
            });
        });

        for (const write of prepared) {
            if (write.existed) {
                renameSync(write.targetPath, write.backupPath);
                write.backupMoved = true;
            }

            renameSync(write.stagePath, write.targetPath);
            write.committed = true;
        }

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

            rmSync(write.stagePath, { force: true });
            rmSync(write.backupPath, { force: true });
        }

        for (const directory of [...new Set(createdDirectories)].reverse()) {
            try {
                rmdirSync(directory);
            } catch {
                // The user or another process added files to this directory.
            }
        }

        throw error;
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
