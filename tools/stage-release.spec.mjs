// @ts-check
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { exportRegistry } from './export-registry.mjs';
import { assertReleaseEvidence } from './stage-release.mjs';
import { verificationStages } from './verify-all.mjs';
import { archiveChecks } from './verify-archive.mjs';

let root = '';

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'iex-stage-'));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

it('labels both static indexes and individual items with the release version without relabeling the checkout', () => {
    const source = join(root, 'registry/registry.json');
    const output = join(root, 'dist/catalog');
    mkdirSync(join(root, 'registry'));
    mkdirSync(join(root, 'packages/ui/utils'), { recursive: true });
    writeFileSync(join(root, 'packages/ui/utils/index.ts'), 'export const answer = 42;');
    writeFileSync(join(root, 'package.json'), JSON.stringify({ peerDependencies: {} }));
    const manifest = JSON.stringify({
        name: 'test-ui',
        version: '0.1.0',
        homepage: 'https://example.org',
        framework: 'angular',
        items: [
            {
                name: 'utils',
                title: 'Utilities',
                type: 'registry:lib',
                description: 'Common utilities',
                dependencies: [],
                registryDependencies: [],
                files: [
                    {
                        path: 'packages/ui/utils/index.ts',
                        type: 'registry:lib',
                        target: 'utils/index.ts',
                    },
                ],
            },
        ],
    });
    writeFileSync(source, manifest);
    exportRegistry(root, output, false, '1.0.0-rc.1');
    for (const path of ['registry.json', 'r/registry.json', 'r/utils.json']) {
        expect(readFileSync(join(output, path), 'utf8')).toContain('"sourceVersion": "1.0.0-rc.1"');
    }
    expect(readFileSync(source, 'utf8')).toBe(manifest);
});

/**
 * Run the release entry point in a disposable repository. Inheriting a parent's
 * Git index or working tree would invalidate the revision and isolation checks.
 * @param {string[]} args Arguments after the script name.
 * @returns {import('node:child_process').SpawnSyncReturns<string>} Process result and diagnostics.
 */
function invoke(...args) {
    const env = Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
    );
    return spawnSync(process.execPath, [resolve('tools/stage-release.mjs'), ...args], {
        cwd: root,
        env,
        encoding: 'utf8',
    });
}

/**
 * Provide the source identity and package metadata shared by public and
 * private release previews without building or installing any dependencies.
 * @returns {void}
 */
function prepareRepository() {
    const env = Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
    );
    execFileSync('git', ['init', '--quiet'], { cwd: root, env });
    execFileSync(
        'git',
        [
            '-c',
            'user.name=Fixture',
            '-c',
            'user.email=fixture@example.test',
            '-c',
            'core.hooksPath=disabled',
            'commit',
            '--allow-empty',
            '--no-gpg-sign',
            '-qm',
            'Fixture',
        ],
        { cwd: root, env },
    );
    for (const path of ['apps/app/src/app/demo/changelog', 'packages/schema', 'registry']) {
        mkdirSync(join(root, path), { recursive: true });
    }
    writeFileSync(
        join(root, 'apps/app/src/app/demo/changelog/entries.ts'),
        'export const CHANGELOG = [];',
    );
    writeFileSync(join(root, 'package.json'), '{"devDependencies":{}}');
    writeFileSync(join(root, 'packages/schema/package.json'), '{"version":"0.1.0"}');
    writeFileSync(join(root, 'registry/registry.json'), '{"version":"0.1.0","items":[]}');
    writeFileSync(join(root, 'pnpm-lock.yaml'), 'lockfileVersion: 9\n');
}

it('previews a candidate without files and refuses version reuse or channel regression', () => {
    prepareRepository();
    const version = '1.0.0-rc.1';
    const preview = invoke('--version', version, '--dry-run');
    expect(preview.status, preview.stderr).toBe(0);
    expect(JSON.parse(preview.stdout)).toMatchObject({
        version,
        sourceVersion: '0.1.0',
        applied: false,
        channel: 'candidate',
    });
    expect(invoke('--version', version).stdout).toBe(preview.stdout);
    expect(existsSync(join(root, 'dist'))).toBe(false);
    const output = join(root, 'dist/releases');
    const sentinel = join(output, version, 'release.json');
    mkdirSync(join(output, version), { recursive: true });
    writeFileSync(sentinel, 'unchanged');
    expect(invoke('--version', version, '--apply').stderr).toContain('already exists');
    expect(invoke('--version', version, '--promote').stderr).toContain('prerelease');
    expect(readFileSync(sentinel, 'utf8')).toBe('unchanged');
    const pointer = join(output, 'candidate.json');
    writeFileSync(pointer, JSON.stringify({ version, sha256: 'a'.repeat(64) }));
    expect(invoke('--version', '0.9.0', '--apply').stderr).toContain('earlier release');
    expect(existsSync(join(output, '.staging'))).toBe(false);
});

it('previews independent npm artifacts without writing to either private channel', () => {
    prepareRepository();
    const version = '1.0.0-rc.1';
    const npm = invoke('--npm', '--version', version, '--dry-run');
    expect(npm.status, npm.stderr).toBe(0);
    expect(JSON.parse(npm.stdout)).toMatchObject({
        version,
        archive: 'iexexchanger-ui-cli-1.0.0-rc.1.tgz',
        directory: 'dist/npm/1.0.0-rc.1',
        channel: 'npm',
        applied: false,
    });
    expect(invoke('--npm', '--promote', '--version', version).stderr).toContain('private');
    expect(existsSync(join(root, 'dist'))).toBe(false);
});

it('allows private and public archives to share a version but refuses to replace either', () => {
    prepareRepository();
    const version = '1.0.0-rc.1';
    mkdirSync(join(root, 'dist/releases', version), { recursive: true });
    expect(invoke('--npm', '--version', version).status).toBe(0);
    const npmOutput = join(root, 'dist/npm', version);
    mkdirSync(npmOutput, { recursive: true });
    expect(invoke('--npm', '--version', version, '--apply').stderr).toContain('already exists');
    expect(existsSync(join(npmOutput, 'candidate.json'))).toBe(false);
    expect(existsSync(join(root, 'dist/npm/candidate.json'))).toBe(false);
    expect(existsSync(join(root, 'dist/releases/candidate.json'))).toBe(false);
});

it('rejects ambiguous package and filesystem versions before touching the output', () => {
    for (const version of ['v1.0.0', '../outside', '1.0.0+build.1', '1.0.0-01']) {
        expect(invoke('--version', version, '--apply').stderr).toContain('canonical SemVer');
    }
    expect(invoke('--version', '1.0.0', '--version', '1.0.1').stderr).toContain('exactly once');
    expect(invoke('--version', '1.0.0', '--apply', '--dry-run').stderr).toContain('Choose');
    expect(existsSync(join(root, 'dist'))).toBe(false);
});

/**
 * Build matching reports for a candidate tested against a different archive. Tests can
 * then remove one piece of evidence without changing the remaining promotion checks.
 */
function releaseEvidence() {
    const source = { digest: 'checkout', revision: 'commit', dirty: false };
    const candidate = { version: '1.0.0', revision: 'catalog', sha256: 'a'.repeat(64) };
    const release = {
        ...source,
        node: process.version,
        stages: verificationStages('pnpm', undefined, true).map((stage) => stage.name),
        activeStage: null,
        status: 'passed',
    };
    const archive = {
        ...candidate,
        status: 'passed',
        previousSha256: 'b'.repeat(64),
        applications: { npm: ['consumer'], pnpm: ['consumer', 'sibling'] },
        upgrade: 'previous-release',
        checks: archiveChecks,
    };
    return { source, candidate, release, archive };
}

it('requires both isolated layouts and the sibling application in the archive report', () => {
    const { source, candidate, release, archive } = releaseEvidence();
    for (const applications of [
        undefined,
        { npm: ['consumer'] },
        { pnpm: ['consumer', 'sibling'] },
        { npm: ['consumer'], pnpm: ['consumer'] },
    ]) {
        const incomplete = { ...archive, applications };
        expect(() =>
            assertReleaseEvidence(source, candidate, release, incomplete, archive.previousSha256),
        ).toThrow(/Archive verification/);
    }
});

it('requires a distinct archive digest or explicit same-release evidence for the first stable release', () => {
    const { source, candidate, release, archive } = releaseEvidence();
    assertReleaseEvidence(source, candidate, release, archive, undefined);
    for (const previousSha256 of [undefined, 'earlier', 'B'.repeat(64), candidate.sha256, 0]) {
        const incomplete = { ...archive, previousSha256 };
        expect(() =>
            assertReleaseEvidence(source, candidate, release, incomplete, undefined),
        ).toThrow(/Archive verification/);
    }
});

it('requires matching source and archive reports including upgrade proof for the previous stable release', () => {
    const { source, candidate, release, archive } = releaseEvidence();
    const previous = archive.previousSha256;
    assertReleaseEvidence(source, candidate, release, archive, previous);
    assertReleaseEvidence(
        source,
        candidate,
        release,
        { ...archive, previousSha256: null, upgrade: 'same-release' },
        undefined,
    );
    for (const change of [
        { dirty: true },
        { revision: 'other' },
        { digest: 'later' },
        { status: 'running' },
        { activeStage: 'verify' },
        { stages: ['verify'] },
        { node: 'other' },
    ]) {
        expect(() =>
            assertReleaseEvidence(source, candidate, { ...release, ...change }, archive, previous),
        ).toThrow(/release:verify/);
    }
    for (const change of [
        { sha256: 'other' },
        { version: '0.2.0' },
        { previousSha256: null },
        { previousSha256: 'c'.repeat(64) },
        { upgrade: 'same-release' },
        { checks: archiveChecks.slice(1) },
        { revision: 'stale' },
        { status: 'failed' },
    ]) {
        expect(() =>
            assertReleaseEvidence(source, candidate, release, { ...archive, ...change }, previous),
        ).toThrow(/Archive verification/);
    }
});
