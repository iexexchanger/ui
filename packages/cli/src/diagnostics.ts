import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { IexUiRegistryItem } from '@iexexchanger/iex-ui-schema';
import { assertProjectCompatibility } from './compatibility.js';
import { assertRealPathInsideDirectory, readJsonFile } from './fs.js';
import { hashContents } from './installation.js';
import { requireJsonObject, requireStringArray } from './json.js';
import { registryCycles } from './registry-graph.js';
import {
    createPackageJsonUpdate,
    resolveRegistryItems,
    resolveRegistrySourcePath,
    type DependencyAddition,
    type LoadedRegistry,
} from './registry.js';

export { registryCycles };

/**
 * Compares source distribution sizes. Each file is gzipped separately, so these figures cannot
 * predict an optimized Angular bundle.
 */
export interface SourceMetrics {
    readonly files: number;
    readonly sourceBytes: number;
    readonly gzipSourceBytes: number;
    readonly packages: readonly string[];
}

/**
 * A component family with its tokens and transitive dependencies.
 */
export interface FamilyReport extends SourceMetrics {
    readonly name: string;
    readonly description: string;
    readonly alternatives: readonly string[];
    readonly dependencies: readonly string[];
    readonly closure: readonly string[];
    readonly tokens: readonly string[];
}

/**
 * Distinguishes a file shared by multiple items from identical bytes stored at separate paths.
 */
export interface RegistryReport {
    readonly items: readonly FamilyReport[];
    readonly total: SourceMetrics & {
        readonly sharedFiles: number;
        readonly duplicateGroups: readonly string[][];
    };
    readonly cycles: readonly string[][];
}

/**
 * Measures the sources for a set of families without modifying the project. Read, compress, and
 * hash each path once per request.
 * @param loaded Validated local registry.
 * @param names Family names in display order.
 * @returns Per-family totals including dependencies, combined size, and exact duplicates.
 */
export function analyzeRegistry(loaded: LoadedRegistry, names: readonly string[]): RegistryReport {
    const metrics = new Map<string, { bytes: number; gzip: number; tokens: string[] }>();
    const hashes = new Map<string, string[]>();
    const occurrences = new Map<string, number>();
    const selected = [...new Set(names)];
    const closure = resolveRegistryItems(loaded, selected);
    for (const item of closure) {
        for (const file of item.files) {
            if (metrics.has(file.path)) {
                continue;
            }
            const contents = readFileSync(resolveRegistrySourcePath(loaded.rootDir, file));
            const hash = hashContents(contents);
            const duplicates = hashes.get(hash) ?? [];
            duplicates.push(file.path);
            hashes.set(hash, duplicates);
            const references = contents.toString('utf8').matchAll(/var\(\s*(--[\w-]+)/gu);
            metrics.set(file.path, {
                bytes: contents.byteLength,
                gzip: gzipSync(contents).byteLength,
                tokens: Array.from(references, (match) => match[1] ?? '').filter(Boolean),
            });
        }
    }

    /**
     * Count each path once per root before combining the totals. This preserves the number of
     * families that share a file.
     */
    function measure(items: readonly IexUiRegistryItem[], countOwners: boolean): SourceMetrics {
        const paths = new Set(items.flatMap((item) => item.files.map((file) => file.path)));
        let sourceBytes = 0;
        let gzipSourceBytes = 0;
        for (const path of paths) {
            const size = metrics.get(path);
            if (!size) throw new Error('Unknown registry path: ' + path);
            sourceBytes += size.bytes;
            gzipSourceBytes += size.gzip;
            if (countOwners) {
                occurrences.set(path, (occurrences.get(path) ?? 0) + 1);
            }
        }
        return {
            files: paths.size,
            sourceBytes,
            gzipSourceBytes,
            packages: [...new Set(items.flatMap((item) => item.dependencies))].sort(),
        };
    }

    const items = selected.map((name): FamilyReport => {
        const root = loaded.itemByName.get(name);
        if (!root) throw new Error('Unknown registry item: ' + name);
        const resolved = resolveRegistryItems(loaded, [name]);
        const tokens = new Set(root.files.flatMap((file) => metrics.get(file.path)?.tokens ?? []));
        return {
            name,
            description: root.description,
            alternatives: requireStringArray(root.meta?.['alternatives'] ?? [], 'alternatives'),
            dependencies: root.registryDependencies,
            closure: resolved.map((item) => item.name),
            tokens: [...tokens].sort(),
            ...measure(resolved, true),
        };
    });
    return {
        items,
        total: {
            ...measure(closure, false),
            sharedFiles: [...occurrences.values()].filter((count) => count > 1).length,
            duplicateGroups: [...hashes.values()].filter((paths) => paths.length > 1),
        },
        cycles: registryCycles(closure),
    };
}

/**
 * Estimates compatibility from declared versions. It neither inspects node_modules nor executes
 * installed packages.
 */
export interface CompatibilityReport {
    readonly compatible: boolean;
    readonly issues: readonly string[];
    readonly additions: readonly DependencyAddition[];
}

/**
 * Applies the installer's version rules for Angular, TypeScript, and peer dependencies.
 * @param loaded Local registry with supported versions.
 * @param cwd Angular project root.
 * @param names Additional families whose dependencies need checking.
 */
export function checkCompatibility(
    loaded: LoadedRegistry,
    cwd: string,
    names: readonly string[],
): CompatibilityReport {
    /**
     * Reads only the specified application or publisher manifest.
     */
    function manifest(root: string): Record<string, unknown> {
        const path = assertRealPathInsideDirectory(root, join(root, 'package.json'), 'workspace');
        return requireJsonObject(readJsonFile(path), 'package.json');
    }
    try {
        assertProjectCompatibility(manifest(cwd), manifest(loaded.rootDir), true);
        const { additions } = createPackageJsonUpdate(loaded, cwd, names);
        return { compatible: true, issues: [], additions };
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not verify dependencies.';
        return { compatible: false, issues: [message], additions: [] };
    }
}
