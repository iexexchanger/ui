import { createRequire } from 'node:module';
import { requireStringRecord, type JsonObject } from './json.js';

/**
 * Subset of semver loaded on demand for dependency ranges and exact published versions.
 */
interface SemverApi {
    /**
     * Normalizes an exact version, dropping build metadata, or returns null.
     */
    valid(version: string): string | null;

    /**
     * Canonicalizes an npm version range for comparison.
     */
    validRange(range: string): string | null;

    /**
     * Checks a single version against the range's prerelease rules.
     */
    satisfies(version: string, range: string): boolean;

    /**
     * Checks for an overlap when both sides allow a range of versions.
     */
    intersects(left: string, right: string): boolean;
}
const require = createRequire(import.meta.url);
const DEPENDENCY_SECTIONS = [
    'dependencies',
    'devDependencies',
    'optionalDependencies',
    'peerDependencies',
] as const;
const ANGULAR_FRAMEWORK_PACKAGES = new Set([
    '@angular/animations', '@angular/common', '@angular/compiler', '@angular/compiler-cli',
    '@angular/core', '@angular/elements', '@angular/forms', '@angular/localize',
    '@angular/platform-browser', '@angular/platform-browser-dynamic', '@angular/platform-server',
    '@angular/router', '@angular/service-worker',
]);

/**
 * CDK accepts several Angular versions. For a pinned app, leaving these required peers
 * implicit lets npm select a newer framework release whose core requirement cannot be met.
 */
export const CDK_FRAMEWORK_PEERS = [
    '@angular/common',
    '@angular/forms',
    '@angular/platform-browser',
] as const;

/**
 * Keep every range declared in package.json. A compatible peer dependency can coexist with an
 * incompatible version in dependencies.
 */
export function readDeclaredDependencies(packageJson: JsonObject): ReadonlyMap<string, readonly string[]> {
    const declarations = new Map<string, string[]>();

    for (const section of DEPENDENCY_SECTIONS) {
        const value = packageJson[section];
        if (value === undefined) {
            continue;
        }

        const dependencies = requireStringRecord(value, `package.json ${section}`);
        for (const [name, version] of Object.entries(dependencies)) {
            const versions = declarations.get(name) ?? [];
            versions.push(version);
            declarations.set(name, versions);
        }
    }

    return declarations;
}

/**
 * Load semver on the first version check so listing and searching components never load the range
 * parser.
 */
function loadSemver(): SemverApi {
    return require('semver') as SemverApi;
}

/**
 * Checks for an exact registry version without accepting ranges or a leading v.
 * @param version Version from the source name or manifest.
 * @returns Whether the version is valid. Compare releases using the original string because
 *   semver.valid strips build metadata.
 */
export function isRegistryVersion(version: string): boolean {
    return /^\d/.test(version) && version.trim() === version && loadSemver().valid(version) !== null;
}

/**
 * Validates the publisher's requirement before proposing a missing package. An empty string cannot
 * authorize an arbitrary version.
 * @param value Value from the publisher's peerDependencies or devDependencies.
 * @returns Whether npm recognizes the version or range.
 */
export function isDependencyRange(value: unknown): value is string {
    if (typeof value !== 'string' || !value.trim()) return false;
    return loadSemver().validRange(value) !== null;
}

/**
 * Checks whether two requirements share a version. Use satisfies for an exact version because
 * intersects can miss prerelease rules at individual range boundaries.
 * @param declared Application constraint.
 * @param required Component constraint.
 * @returns False if either entry is invalid or the ranges have no version in common.
 */
function shareVersion(declared: string, required: string): boolean {
    const semver = loadSemver();
    const projectRange = semver.validRange(declared);
    const registryRange = semver.validRange(required);
    if (!projectRange || !registryRange) return false;
    if (semver.valid(registryRange)) return semver.satisfies(registryRange, projectRange);
    if (semver.valid(projectRange)) return semver.satisfies(projectRange, registryRange);
    return semver.intersects(projectRange, registryRange);
}

/**
 * Checks compatibility before planning files and dependencies.
 * @param name npm package name for diagnostics.
 * @param declared Application version or range.
 * @param required Publisher's version or range.
 * @throws If the application and registry have no allowed version in common.
 */
export function assertCompatibleDependency(name: string, declared: string, required: string): void {
    if (!shareVersion(declared, required)) {
        throw new Error(
            `Incompatible dependency ${name}: project declares ${declared}, registry requires ${required}. `
            + 'Resolve this version before installing UI files.',
        );
    }
}

/**
 * An exact core version constrains every Angular framework package. Report where
 * that pin comes from even if the app declares a range or omits the peer entirely.
 */
function assertFrameworkPin(name: string, angularVersion: string, required: string): void {
    if (!shareVersion(angularVersion, required)) {
        throw new Error(
            `Incompatible dependency ${name}: registry requires ${required}, but the project pins @angular/core to ${angularVersion}.`,
        );
    }
}

/**
 * Match new framework dependencies to the app's exact Angular version, including localize
 * and its compiler peers. CDK and the build tools have independent release schedules.
 *
 * @throws If the app's pin falls outside the publisher's supported range.
 */
export function missingDependencyVersion(
    name: string,
    required: string,
    angularVersion: string | undefined,
): string {
    if (!angularVersion || !ANGULAR_FRAMEWORK_PACKAGES.has(name)) {
        return required;
    }
    assertFrameworkPin(name, angularVersion, required);
    return angularVersion;
}

/**
 * Check each declared framework, build tool and TypeScript constraint before planning files.
 * Both the app and the publisher must allow the exact core release for each framework
 * package. Two broad ranges can overlap only above the application's pinned version.
 *
 * @returns The app's exact core version, or undefined when the package manager may choose it.
 */
export function assertProjectCompatibility(
    packageJson: JsonObject,
    repositoryPackageJson: JsonObject,
    requireAngular = false,
): string | undefined {
    const declared = readDeclaredDependencies(packageJson);
    if (requireAngular && !declared.has('@angular/core')) {
        throw new Error('Angular application package.json must declare @angular/core before init.');
    }

    const angularVersion = declared
        .get('@angular/core')
        ?.map((range) => loadSemver().validRange(range) ?? '')
        .find(isRegistryVersion);
    const supported = {
        ...requireStringRecord(repositoryPackageJson['devDependencies'] ?? {}, 'registry devDependencies'),
        ...requireStringRecord(repositoryPackageJson['peerDependencies'] ?? {}, 'registry peerDependencies'),
    };
    for (const [name, versions] of declared) {
        if (!name.startsWith('@angular/') && name !== 'typescript' && name !== 'rxjs') {
            continue;
        }
        const required = supported[name]
            ?? (ANGULAR_FRAMEWORK_PACKAGES.has(name) ? supported['@angular/core'] : undefined);
        if (required === undefined) {
            continue;
        }
        const pinned = angularVersion && ANGULAR_FRAMEWORK_PACKAGES.has(name);
        if (pinned) {
            assertFrameworkPin(name, angularVersion, required);
        }
        for (const version of versions) {
            assertCompatibleDependency(name, version, required);
            if (pinned && !shareVersion(version, angularVersion)) {
                throw new Error(
                    `Incompatible dependency ${name}: ${version} does not allow the project's @angular/core version ${angularVersion}.`,
                );
            }
        }
    }
    return angularVersion;
}
