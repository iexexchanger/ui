// @ts-check
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
    lstatSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    renameSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs, isDeepStrictEqual } from 'node:util';
import { requireObject } from './generation.mjs';
import { captureRevision } from './release-proof.mjs';
import { verificationStages } from './verify-all.mjs';
import { archiveChecks, publicCliPackage } from './verify-archive.mjs';
import { archiveName, packNpmPackages } from './npm-packages.mjs';

/** @typedef {ReturnType<typeof captureRevision>} Source */

/** @type {{valid: (version: string) => string | null, gt: (a: string, b: string) => boolean}} */
const semver = createRequire(
    join(dirname(fileURLToPath(import.meta.url)), '../packages/cli/package.json'),
)('semver');

/**
 * Validate the exact version before using it in any path. npm strips build metadata
 * from package versions, so accepting a normalized spelling could hide a collision.
 * @param {unknown} value Proposed release version.
 * @returns {string} Canonical npm version.
 */
function releaseVersion(value) {
    if (typeof value !== 'string' || semver.valid(value) !== value) {
        throw new Error('Pass --version with a canonical SemVer version, such as 1.2.0-rc.1.');
    }
    return value;
}

/**
 * Use the same digest format as the source installer and archive verification tools.
 * @param {string | Uint8Array} contents A file or serialized manifest.
 * @returns {string} Lowercase SHA-256 digest.
 */
function digest(contents) {
    return createHash('sha256').update(contents).digest('hex');
}

/**
 * Check the outer document before accessing metadata or evidence properties.
 * @param {string} path Local JSON file.
 * @returns {Record<string, unknown>} Document fields for further validation.
 */
function document(path) {
    if (!exists(path, 'file')) throw new Error(`Required metadata is missing at ${path}.`);
    return requireObject(JSON.parse(readFileSync(path, 'utf8')), path);
}

/**
 * Bind catalog and package versions to an immutable source identity. Recipe consumers
 * can match the original registry revision even after the npm version changes.
 * @param {string} version Exact version passed to the CLI packer.
 * @param {Source} source Snapshot taken before staging starts.
 * @param {boolean} npm Use the scoped CLI filename for public packaging.
 */
function releasePlan(version, source, npm) {
    const original = document('registry/registry.json');
    const manifest = document('package.json');
    const dependencies = requireObject(manifest['devDependencies'], 'devDependencies');
    const notes = 'apps/app/src/app/demo/changelog/entries.ts';
    return {
        version,
        source,
        sourceVersion: original['version'],
        sourceRevision: digest(JSON.stringify(original)),
        revision: digest(JSON.stringify({ ...original, version })),
        archive: npm ? archiveName(publicCliPackage, version) : `iex-ui-${version}.tgz`,
        changelog: { path: notes, sha256: digest(readFileSync(notes)) },
        publisher: {
            node: process.version,
            packageManager: manifest['packageManager'],
            lockSha256: digest(readFileSync('pnpm-lock.yaml')),
            schemaVersion: document('packages/schema/package.json')['version'],
        },
        compatibility: {
            angular: dependencies['@angular/core'],
            cdk: dependencies['@angular/cdk'],
            typescript: dependencies['typescript'],
        },
    };
}

/**
 * Reject linked directories and special files, including dangling links that a normal
 * existence check would miss. Both release targets write below dist.
 * @param {string} path Candidate directory or metadata path.
 * @param {'directory'|'file'} kind Expected type when the entry exists.
 * @returns {boolean} Whether a safe entry already exists.
 */
function exists(path, kind) {
    const entry = lstatSync(path, { throwIfNoEntry: false });
    if (!entry) return false;
    if (kind === 'directory' ? !entry.isDirectory() : !entry.isFile()) {
        throw new Error(`Expected a regular ${kind} at ${path}.`);
    }
    return true;
}

/**
 * Bind every delivered path and byte to the candidate pointer. Include auxiliary
 * templates and generated examples that are outside the native registry checksum.
 * @param {string} directory Complete staged release with its archive and both catalogs.
 * @returns {string} Digest independent of filesystem order, timestamps and separators.
 */
export function artifactDigest(directory) {
    const hash = createHash('sha256');
    /**
     * Inspect each entry before descending so a symlink cannot add files from
     * elsewhere on the machine. The channel covers the top-level manifest separately.
     * @param {string} prefix Portable directory name with a trailing slash, or empty at the root.
     * @returns {void}
     */
    function visit(prefix) {
        for (const entry of readdirSync(join(directory, prefix)).sort()) {
            const name = prefix + entry;
            if (name === 'release.json') continue;
            const path = join(directory, name);
            if (lstatSync(path).isDirectory()) {
                visit(name + '/');
                continue;
            }
            exists(path, 'file');
            const data = readFileSync(path);
            hash.update(JSON.stringify([name, data.length])).update(data);
        }
    }
    visit('');
    return hash.digest('hex');
}

/**
 * Pack only the CLI allowlist with lifecycle scripts disabled. Extract the source
 * directory from that same staging tree so the offline and HTTPS catalogs agree.
 * @param {ReturnType<typeof releasePlan>} plan Immutable input revision.
 * @param {string} temporary Empty sibling directory, relative to the checkout.
 * @param {boolean} npm Package the public pair and isolate files intended for static hosting.
 * @returns {Promise<void>} Resolves once every candidate file has been written.
 */
async function packCandidate(plan, temporary, npm) {
    const staging = temporary + '/package';
    execFileSync(process.execPath, [
        'tools/run-cli.mjs',
        'pack',
        staging,
        '--version',
        plan.version,
    ]);
    const cli = document(join(staging, 'package.json'));
    const registry = document(join(staging, 'catalog/registry/registry.json'));
    if (
        cli['private'] !== true ||
        cli['version'] !== plan.version ||
        cli['iexRegistryRevision'] !== plan.revision ||
        digest(JSON.stringify(registry)) !== plan.revision
    ) {
        throw new Error('The packed CLI and registry must match this release.');
    }

    const site = npm ? join(temporary, 'site') : temporary;
    const packages = npm ? packNpmPackages(temporary, cli, plan.version) : undefined;
    if (packages) {
        if (packages.archive !== plan.archive) throw new Error('Unexpected public archive name.');
        mkdirSync(site);
    } else {
        execFileSync('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', '..'], {
            cwd: staging,
        });
        const archives = readdirSync(temporary).filter((name) => name.endsWith('.tgz'));
        if (archives.length !== 1) throw new Error('Expected one npm archive.');
        renameSync(join(temporary, archives[0]), join(temporary, plan.archive));
    }
    for (const name of ['catalog', 'THIRD_PARTY_NOTICES.md', 'apps']) {
        if (name === 'apps' && !exists(join(staging, name), 'directory')) continue;
        renameSync(join(staging, name), join(site, name));
    }
    rmSync(staging, { recursive: true });

    // run-cli builds the matching CLI modules before the exporter imports them.
    const { exportRegistry } = await import('./export-registry.mjs');
    const items = exportRegistry(process.cwd(), site, false, plan.version);
    const metadata = {
        ...plan,
        cli: {
            name: packages?.name ?? cli['name'],
            version: cli['version'],
            engines: cli['engines'],
        },
        ...(packages && {
            schema: {
                ...packages.schema,
                sha256: digest(readFileSync(join(temporary, packages.schema.archive))),
            },
        }),
        items,
        sha256: digest(readFileSync(join(temporary, plan.archive))),
        artifactDigest: artifactDigest(temporary),
    };
    writeFileSync(join(temporary, 'release.json'), JSON.stringify(metadata, null, 2) + '\n', {
        flag: 'wx',
    });
}

/**
 * Accept only the lowercase hexadecimal representation emitted by the archive verifier
 * so channel records and upgrade reports compare the same unambiguous digest format.
 * @param {unknown} value Checksum read from an external JSON document.
 * @returns {value is string} Whether the value represents a SHA-256 digest.
 */
function isArchiveDigest(value) {
    return typeof value === 'string' && /^[0-9a-f]{64}$/u.test(value);
}

/**
 * Require both consumer layouts in the isolated archive run alongside the source proof.
 * The first release may use a same-release check with an explicit null previous digest.
 * Every later release must exercise an upgrade from the previous stable archive.
 * @param {Source} source The exact clean checkout, including the publisher lockfile.
 * @param {{version: string, revision: string, sha256: string}} candidate Staged binary identity.
 * @param {unknown} releaseProof Local release:verify checkpoint.
 * @param {unknown} archiveProof Output of the isolated consumer tests.
 * @param {string | undefined} previousSha256 Previous stable binary when present.
 * @returns {void}
 */
export function assertReleaseEvidence(
    source,
    candidate,
    releaseProof,
    archiveProof,
    previousSha256,
) {
    const report = requireObject(releaseProof, 'release report');
    const stages = verificationStages('pnpm', undefined, true).map((stage) => stage.name);
    if (
        source.dirty ||
        report['dirty'] !== false ||
        report['revision'] !== source.revision ||
        report['digest'] !== source.digest ||
        report['node'] !== process.version ||
        report['status'] !== 'passed' ||
        report['activeStage'] !== null ||
        !isDeepStrictEqual(report['stages'], stages)
    ) {
        throw new Error('Stable promotion requires release:verify on the same clean checkout.');
    }
    const archive = requireObject(archiveProof, 'archive report');
    const baseline = archive['previousSha256'];
    const expectedUpgrade = baseline === null ? 'same-release' : 'previous-release';
    const applications = { npm: ['consumer'], pnpm: ['consumer', 'sibling'] };
    if (
        archive['status'] !== 'passed' ||
        archive['version'] !== candidate.version ||
        archive['revision'] !== candidate.revision ||
        archive['sha256'] !== candidate.sha256 ||
        archive['upgrade'] !== expectedUpgrade ||
        !isDeepStrictEqual(archive['applications'], applications) ||
        !isDeepStrictEqual(archive['checks'], archiveChecks) ||
        (baseline !== null && (!isArchiveDigest(baseline) || baseline === candidate.sha256)) ||
        (previousSha256 !== undefined && baseline !== previousSha256)
    ) {
        throw new Error(
            'Archive verification must cover the npm and pnpm applications and the expected upgrade.',
        );
    }
}

/**
 * Derive the channel record from the actual bytes. The pointer also seals the
 * metadata, including the recorded catalog versions and source digest.
 * @param {string} directory Staged candidate directory.
 * @param {ReturnType<typeof releasePlan>} plan Identity derived from the active source.
 */
function channelRecord(directory, plan) {
    const metadataPath = join(directory, 'release.json');
    const metadata = document(metadataPath);
    const { cli, items, sha256, artifactDigest: expectedDigest, ...original } = metadata;
    if (
        !isDeepStrictEqual(original, plan) ||
        expectedDigest !== artifactDigest(directory) ||
        typeof sha256 !== 'string' ||
        sha256 !== digest(readFileSync(join(directory, plan.archive)))
    ) {
        throw new Error('Candidate bytes or source inputs changed. Stage a new version.');
    }
    return {
        version: plan.version,
        revision: plan.revision,
        sha256,
        metadataSha256: digest(readFileSync(metadataPath)),
    };
}

/**
 * Check a monotonic channel advance. Metadata collisions and unsupported channel
 * documents must stop the operation before a previously working pointer changes.
 * @param {string} path Relative channel file path.
 * @param {string} version Proposed exact release version.
 * @returns {string | undefined} Previous archive checksum if this channel already exists.
 */
function previousArchive(path, version) {
    if (!exists(path, 'file')) return undefined;
    const previous = document(path);
    const sha256 = previous['sha256'];
    if (!isArchiveDigest(sha256) || !semver.gt(version, releaseVersion(previous['version']))) {
        throw new Error(`Expected a valid earlier release in ${path}.`);
    }
    return sha256;
}

/**
 * Only the current candidate can advance to stable. Verify the entire candidate
 * tree before considering the test records kept outside the deliverable.
 * @param {string} directory Existing immutable release directory.
 * @param {ReturnType<typeof releasePlan>} plan Expected version and checkout identity.
 * @param {string | undefined} previous Previous stable archive checksum.
 */
function checkPromotion(directory, plan, previous) {
    if (plan.version.includes('-')) throw new Error('A prerelease cannot become stable.');
    const record = channelRecord(directory, plan);
    if (!isDeepStrictEqual(record, document('dist/releases/candidate.json'))) {
        throw new Error('Only the current candidate can be promoted.');
    }
    if (plan.source.dirty) throw new Error('Stage a clean checkout before promotion.');
    exists('dist/verification', 'directory');
    assertReleaseEvidence(
        plan.source,
        record,
        document('dist/verification/release.json'),
        document(`dist/verification/archive-${plan.version}.json`),
        previous,
    );
    return record;
}

/**
 * Keep every intermediate write on the same volume and outside the final directory.
 * The local lock serializes channel checks and renames across concurrent invocations.
 * @param {ReturnType<typeof releasePlan>} plan Source and intended archive identity.
 * @param {boolean} promote Advance stable without rebuilding if true.
 * @param {boolean} apply Preview the requested operation when false.
 * @param {boolean} npm Keep npm artifacts entirely separate from private channels.
 * @returns {Promise<void>} Resolves after staging or promotion succeeds.
 */
async function stage(plan, promote, apply, npm) {
    const output = npm ? 'dist/npm' : 'dist/releases';
    const destination = output + '/' + plan.version;
    const channel = output + (promote ? '/stable.json' : '/candidate.json');
    const lock = output + '/.staging';
    exists('dist', 'directory');
    exists(output, 'directory');
    if (exists(lock, 'directory')) throw new Error('Another release may be in progress.');
    if (apply) {
        mkdirSync(output, { recursive: true });
        mkdirSync(lock);
    }

    try {
        const present = exists(destination, 'directory');
        if (!promote && present) throw new Error('A release with this version already exists.');
        if (promote && !present) throw new Error('Stage the candidate before promotion.');
        const pending = lock + '/candidate';
        const previous = npm ? undefined : previousArchive(channel, plan.version);
        const promoted = promote ? checkPromotion(destination, plan, previous) : undefined;
        if (!promote && apply) {
            mkdirSync(pending);
            await packCandidate(plan, pending, npm);
        }
        if (!apply) return;
        if (!isDeepStrictEqual(plan.source, captureRevision())) {
            throw new Error('Source files changed while staging this release.');
        }
        if (npm) {
            if (exists(destination, 'directory')) throw new Error('Release directory changed.');
            renameSync(pending, destination);
            return;
        }
        const record = promoted ?? channelRecord(pending, plan);
        const pointer = lock + '/channel.json';
        writeFileSync(pointer, JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
        if (!promote) {
            if (exists(destination, 'directory')) throw new Error('Release directory changed.');
            renameSync(pending, destination);
        }
        renameSync(pointer, channel);
    } finally {
        if (apply) rmSync(lock, { recursive: true, force: true });
    }
}

/**
 * The default preview checks names and collisions without writing files. Promotion
 * previews additionally check verification evidence and the exact staged bytes.
 * @param {string[]} args Arguments after the script filename.
 * @returns {Promise<void>} Successful command output is a JSON object.
 */
async function main(args) {
    const { values, tokens } = parseArgs({
        args,
        tokens: true,
        options: {
            version: { type: 'string' },
            apply: { type: 'boolean', default: false },
            'dry-run': { type: 'boolean', default: false },
            promote: { type: 'boolean', default: false },
            npm: { type: 'boolean', default: false },
        },
    });
    const version = releaseVersion(values.version);
    if (values.apply && values['dry-run']) throw new Error('Choose --apply or --dry-run.');
    if (
        tokens.filter((token) => token.kind === 'option' && token.name === 'version').length !== 1
    ) {
        throw new Error('Pass --version exactly once.');
    }
    if (values.npm && values.promote) throw new Error('Promotion is only for private releases.');
    const plan = releasePlan(version, captureRevision(), values.npm);
    await stage(plan, values.promote, values.apply, values.npm);
    const channel = values.promote ? 'stable' : 'candidate';
    const result = {
        ...plan,
        directory: (values.npm ? 'dist/npm/' : 'dist/releases/') + version,
        channel: values.npm ? 'npm' : channel,
        applied: values.apply,
    };
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    try {
        await main(process.argv.slice(2));
    } catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exitCode = 1;
    }
}
