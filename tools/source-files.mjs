// @ts-check
import { readdirSync } from 'node:fs';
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
