// @ts-check
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ignoredDirectories = new Set(['.angular', '.git', 'coverage', 'dist', 'node_modules']);

/**
 * Lists direct source subdirectories in stable order. Apply the same traversal boundaries to
 * families and nested files.
 * @param {string} directory Installation or source directory.
 * @returns {string[]} Sorted absolute directory paths.
 */
export function listSourceDirectories(directory) {
    return readdirSync(directory, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && !ignoredDirectories.has(entry.name))
        .map((entry) => join(directory, entry.name))
        .sort();
}

/**
 * Lists source files while skipping dependencies, build output, and symlinks.
 * @param {string} rootDirectory Source tree to inspect.
 * @returns {string[]} Absolute regular file paths in stable order.
 */
export function listSourceFiles(rootDirectory) {
    /** @type {string[]} */
    const files = [];
    /**
     * Append files to the shared result without copying arrays for subtrees.
     * @param {string} directory Current directory.
     * @returns {void}
     */
    function visit(directory) {
        for (const entry of readdirSync(directory, { withFileTypes: true })) {
            const path = join(directory, entry.name);
            if (entry.isFile()) {
                files.push(path);
            } else if (entry.isDirectory() && !ignoredDirectories.has(entry.name)) {
                visit(path);
            }
        }
    }
    visit(rootDirectory);
    return files.sort();
}

/**
 * Identifies the root instruction file when it is excluded only in this local checkout.
 * Tracked files, project ignore rules and source copies without Git remain subject to audit.
 *
 * @param {string} root Absolute workspace root.
 * @param {string} file Candidate file in the source tree.
 * @returns {boolean} Whether Git confirms a private workspace exclusion.
 */
export function isLocalWorkspaceInstruction(root, file) {
    if (file !== join(root, 'AGENTS.md') || !existsSync(join(root, '.git'))) return false;
    const result = spawnSync('git', ['check-ignore', '--verbose', '--', 'AGENTS.md'], {
        cwd: root,
        encoding: 'utf8',
    });
    return result.status === 0 && result.stdout.startsWith('.git/info/exclude:');
}

/**
 * Returns an editor entry point relative to the UI package. Public API checks and the
 * provider guide use the same paths for eager and on-demand Angular providers.
 * @param {string} path Package-relative module path with forward slashes.
 * @returns {boolean} Whether a consumer can import this editor entry point directly.
 */
export function isFormEditorEntry(path) {
    return /^integrations\/form-editors\/[^/]+\/(?:index|lazy)\.ts$/.test(path);
}
