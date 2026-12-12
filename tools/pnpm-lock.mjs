// @ts-check
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseAllDocuments } from 'yaml';

/**
 * Keep the full peer context on each npm reference when traversing snapshots.
 * @typedef {{ name: string, version: string, snapshotKey: string }} LockedResolution
 */

/**
 * Checks an external YAML value, excluding arrays and null.
 * @param {unknown} value Value from the lockfile.
 * @returns {value is Record<string, unknown>} Whether named fields are available.
 */
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads fields from a valid object only.
 * @param {unknown} value Possible lockfile section.
 * @returns {Record<string, unknown>} Section fields or an empty record.
 */
function record(value) {
    return isRecord(value) ? value : {};
}

/**
 * Extracts an exact npm version from a pnpm reference. Ignore local packages. Peer suffixes
 * describe the installation context separately from the package version.
 * @param {unknown} value String reference or root importer record.
 * @returns {string | null} Exact version without the peer suffix, if available.
 */
function exactVersion(value) {
    const reference = typeof value === 'string' ? value : record(value)['version'];
    if (typeof reference !== 'string') {
        return null;
    }
    const version = reference.split('(')[0] ?? '';
    return /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/u.test(version)
        ? version
        : null;
}

/**
 * Splits a packages or snapshots key into an npm name and version. Find the last @ before the peer
 * suffix to preserve scoped names.
 * @param {string} key Package key in a pnpm lockfile.
 * @returns {LockedResolution | null} Parsed npm reference, or no result for an invalid key.
 */
function packageResolution(key) {
    const withoutPeers = key.split('(')[0] ?? '';
    const separator = withoutPeers.lastIndexOf('@');
    if (separator <= 0) {
        return null;
    }
    const name = withoutPeers.slice(0, separator);
    const version = exactVersion(withoutPeers.slice(separator + 1));
    return version === null ? null : { name, version, snapshotKey: key };
}

/**
 * Associates a dependency with its exact version and full snapshot key.
 * @param {string} name Name from an importer or snapshot.
 * @param {unknown} value String reference or dependency record.
 * @returns {LockedResolution | null} Resolved npm reference, excluding local packages.
 */
function dependencyResolution(name, value) {
    const reference = typeof value === 'string' ? value : record(value)['version'];
    const version = exactVersion(reference);
    return typeof reference === 'string' && version !== null
        ? { name, version, snapshotKey: `${name}@${reference}` }
        : null;
}

/**
 * Collect every version for a name so YAML field order and traversal order cannot mask ambiguity.
 * @param {Map<string, Set<string>>} candidates Candidates at the current priority.
 * @param {LockedResolution} resolution Resolved npm package reference.
 */
function addCandidate(candidates, resolution) {
    const versions = candidates.get(resolution.name) ?? new Set();
    versions.add(resolution.version);
    candidates.set(resolution.name, versions);
}

/**
 * Accept only unambiguous names at this priority. Block lower priorities from picking an arbitrary
 * fallback for an ambiguous name.
 * @param {Map<string, string>} versions Versions selected so far.
 * @param {Set<string>} claimed Names claimed by higher priorities.
 * @param {Map<string, Set<string>>} candidates Candidates at this priority.
 */
function selectCandidates(versions, claimed, candidates) {
    for (const [name, choices] of candidates) {
        if (claimed.has(name)) {
            continue;
        }
        claimed.add(name);
        if (choices.size === 1) {
            for (const version of choices) {
                versions.set(name, version);
            }
        }
    }
}

/**
 * Follows runtime and optional dependencies without revisiting cycles. Keep the peer suffix in the
 * node identity because different contexts can resolve different transitive dependencies.
 * @param {Record<string, unknown>} snapshots Validated snapshot entries.
 * @param {LockedResolution[]} roots Starting dependencies.
 * @returns {Map<string, Set<string>>} Versions reachable from these roots.
 */
function graphCandidates(snapshots, roots) {
    /** @type {Map<string, Set<string>>} */
    const candidates = new Map();
    const queue = [...roots];
    const visited = new Set();
    for (let index = 0; index < queue.length; index++) {
        const current = queue[index];
        if (!current || visited.has(current.snapshotKey)) {
            continue;
        }
        visited.add(current.snapshotKey);
        addCandidate(candidates, current);
        const snapshot = record(snapshots[current.snapshotKey]);
        for (const section of ['dependencies', 'optionalDependencies']) {
            for (const [name, dependency] of Object.entries(record(snapshot[section]))) {
                const resolution = dependencyResolution(name, dependency);
                if (resolution !== null) {
                    queue.push(resolution);
                }
            }
        }
    }
    return candidates;
}

/**
 * Selects the project's dependency document. pnpm 12 stores its own installation in a separate
 * YAML document. Keep those packages out of the consumer's dependencies.
 * @param {string} source Complete pnpm-lock.yaml contents including document separators.
 * @returns {Record<string, unknown>} The project's dependency lock.
 * @throws {Error} If YAML is malformed, the root has the wrong type, or the selection is
 *   ambiguous.
 */
function projectLock(source) {
    /** @type {Record<string, unknown>[]} */
    const projectDocuments = [];
    for (const document of parseAllDocuments(source)) {
        const error = document.errors[0];
        if (error) {
            throw error;
        }
        /** @type {unknown} */
        const value = document.toJS();
        if (!isRecord(value)) {
            throw new Error('Invalid pnpm lockfile: expected a YAML mapping');
        }
        const importer = record(record(value['importers'])['.']);
        const hasProjectDependencies = ['dependencies', 'devDependencies', 'optionalDependencies']
            .some((section) => section in importer);
        if ('packageManagerDependencies' in importer && !hasProjectDependencies) {
            continue;
        }
        projectDocuments.push(value);
    }
    const [project] = projectDocuments;
    if (projectDocuments.length !== 1 || !project) {
        throw new Error('Invalid pnpm lockfile: expected exactly one project dependency document');
    }
    return project;
}

/**
 * Reads exact versions from pnpm-lock.yaml. Prefer the root importer, then the @angular/build
 * graph, other root graphs, and finally unique package entries. This selects Angular's toolchain
 * even in workspaces with multiple bundlers. Skip local links, ambiguous versions, and malformed
 * entries.
 * @param {string} root Project root containing the lockfile.
 * @returns {Map<string, string>} Unambiguous npm versions.
 * @throws {Error} If the lockfile is missing, invalid, or lacks a YAML mapping.
 */
export function lockedPackageVersions(root) {
    const parsed = projectLock(readFileSync(join(root, 'pnpm-lock.yaml'), 'utf8'));
    const importer = record(record(parsed['importers'])['.']);
    /** @type {Map<string, Set<string>>} */
    const directCandidates = new Map();
    /** @type {LockedResolution[]} */
    const directResolutions = [];
    const invalidDirectNames = new Set();
    for (const section of ['dependencies', 'devDependencies', 'optionalDependencies']) {
        for (const [name, dependency] of Object.entries(record(importer[section]))) {
            const resolution = dependencyResolution(name, dependency);
            if (resolution === null) {
                invalidDirectNames.add(name);
            } else {
                addCandidate(directCandidates, resolution);
                directResolutions.push(resolution);
            }
        }
    }
    /** @type {Map<string, string>} */
    const versions = new Map();
    const claimed = new Set(invalidDirectNames);
    selectCandidates(versions, claimed, directCandidates);
    const snapshots = record(parsed['snapshots']);
    selectCandidates(
        versions,
        claimed,
        graphCandidates(snapshots, directResolutions.filter(({ name }) => name === '@angular/build')),
    );
    selectCandidates(versions, claimed, graphCandidates(snapshots, directResolutions));
    /** @type {Map<string, Set<string>>} */
    const fallbackCandidates = new Map();
    for (const [key, entry] of Object.entries(record(parsed['packages']))) {
        if (!isRecord(entry)) {
            continue;
        }
        const resolution = packageResolution(key);
        if (resolution !== null) {
            addCandidate(fallbackCandidates, resolution);
        }
    }
    selectCandidates(versions, claimed, fallbackCandidates);
    return versions;
}
