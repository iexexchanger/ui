import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { IexUiRegistryItem } from '@iexexchanger/iex-ui-schema';
import { isRegistryVersion } from './compatibility.js';
import { assertRealPathInsideDirectory } from './fs.js';
import { registryContentHash } from './registry.js';

const maxCandidates = 8;

/**
 * Find real child directories without following links in a consumer-controlled cache.
 * The most recently written directories have the best chance of matching current source bytes.
 */
function recentDirectories(parent: string, accept: (name: string) => boolean): string[] {
    if (!existsSync(parent)) return [];
    const entries: { path: string; modified: number }[] = [];
    for (const entry of readdirSync(parent, { withFileTypes: true })) {
        if (!entry.isDirectory() || !accept(entry.name)) continue;
        const path = join(parent, entry.name);
        const stat = lstatSync(path, { throwIfNoEntry: false });
        if (stat?.isDirectory()) entries.push({ path, modified: stat.mtimeMs });
    }
    return entries
        .sort((left, right) => right.modified - left.modified)
        .slice(0, maxCandidates)
        .map((entry) => entry.path);
}

/**
 * Search the exact selection first, then nearby snapshots in the same namespace. Bound the
 * number of candidates so long-lived installations do not scan every release on each fetch.
 *
 * @param target Absolute destination with a verified, symlink-free parent path.
 */
function* candidates(target: string): Generator<string> {
    const version = dirname(target);
    const namespace = dirname(version);
    let count = 1;
    yield target;
    const versions = new Set([version, ...recentDirectories(namespace, isRegistryVersion)]);
    for (const directory of versions) {
        const paths = recentDirectories(directory, (name: string): boolean =>
            /^[a-f0-9]{64}(?:\.[a-f0-9]{64})?$/.test(name),
        );
        for (const path of paths) {
            if (path === target) continue;
            yield path;
            count++;
            if (count === maxCandidates) return;
        }
    }
}

/**
 * Reuse immutable snapshot files as a cache without creating a second copy on disk. The fresh
 * publisher manifest supplies every path and checksum. Never trust a previous snapshot's index.
 * A missing or changed cache entry falls back to HTTPS, and publication still rejects changes
 * to the destination snapshot. Shared paths count once in the returned map.
 *
 * @param target Canonical destination of the requested snapshot.
 * @param items Selected publisher entries with validated paths.
 * @param fileLimit Maximum bytes per cached file, identical to the HTTPS limit.
 * @param readLimit Maximum cumulative bytes read, including rejected cache entries.
 * @returns Original bytes only for items matching their current content hash in manifest order.
 */
export function readCachedSources(
    target: string,
    items: readonly IexUiRegistryItem[],
    fileLimit: number,
    readLimit: number,
): Map<string, Buffer> {
    const accepted = new Map<string, Buffer>();
    const pending = new Set(items);
    let remaining = readLimit;
    for (const directory of candidates(target)) {
        if (!existsSync(directory)) continue;
        for (const item of pending) {
            const files: { path: string; content: Buffer }[] = [];
            for (const { path } of item.files) {
                const existing = accepted.get(path);
                if (existing) {
                    files.push({ path, content: existing });
                    continue;
                }
                const absolute = join(directory, path);
                const stat = lstatSync(absolute, { throwIfNoEntry: false });
                if (!stat?.isFile() || stat.size > fileLimit || stat.size > remaining) break;
                if (assertRealPathInsideDirectory(directory, absolute, 'snapshot') !== absolute)
                    break;
                const content = readFileSync(absolute);
                remaining -= content.length;
                if (remaining < 0 || content.length > fileLimit) break;
                files.push({ path, content });
            }
            if (
                files.length === item.files.length &&
                registryContentHash(files) === item.meta?.['contentHash']
            ) {
                for (const { path, content } of files) accepted.set(path, content);
                pending.delete(item);
            }
        }
        if (pending.size === 0 || remaining <= 0) break;
    }
    return accepted;
}
