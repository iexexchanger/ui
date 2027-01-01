import { describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
    archiveInputs,
    assertPublicCliManifest,
    consumerSnapshot,
    recordVerification,
} from './verify-archive.mjs';

const publicManifest = {
    name: '@iexexchanger/ui-cli',
    repository: { directory: 'packages/cli' },
    publishConfig: { access: 'public' },
    bin: { 'iex-ui': 'bin/iex-ui.js' },
    dependencies: {
        '@angular/compiler': '22.2.6',
        postcss: '8.5.33',
        semver: '7.8.6',
        typescript: '6.0.3',
    },
};

/**
 * Exercise option parsing and the archive identity checks before an installer can run.
 * Each supplied manifest becomes the only file in a disposable npm-shaped tarball.
 * @param {string[]} options Verifier options other than archive paths.
 * @param {Record<string, unknown>} [candidate] Current CLI package metadata.
 * @param {Record<string, unknown>} [previous] Metadata for a separate upgrade baseline.
 * @returns {string} Failure diagnostic from the standalone verifier.
 */
function rejection(options, candidate, previous) {
    const root = mkdtempSync(join(tmpdir(), 'iex-archive-options-'));
    try {
        mkdirSync(join(root, 'package'));
        const args = [resolve('tools/verify-archive.mjs'), ...options];
        for (const [flag, manifest] of Object.entries({ archive: candidate, previous })) {
            if (!manifest) continue;
            const file = flag + '.tgz';
            writeFileSync(join(root, 'package/package.json'), JSON.stringify(manifest));
            execFileSync('tar', ['-czf', file, 'package/package.json'], { cwd: root });
            args.push('--' + flag, file);
        }
        const result = spawnSync(process.execPath, args, {
            cwd: root,
            encoding: 'utf8',
            env: { ...process.env, npm_config_offline: 'true' },
        });
        expect(result.status).toBe(1);
        expect(result.stdout).toBe('');
        return result.stderr;
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
}

describe('installed archive verification', () => {
    it('requires an explicit tarball instead of generating a private CLI for public checks', () => {
        expect(rejection(['--public'])).toContain('Pass --archive with --public');
    });

    it('keeps private archives as the default and checks the selected package before installation', () => {
        const legacy = { name: '@iexexchanger/iex-ui-cli', private: true };
        expect(rejection([], publicManifest)).toContain(
            'Expected a CLI archive named ' + legacy.name,
        );
        expect(rejection(['--public'], legacy)).toContain(
            'Expected a CLI archive named ' + publicManifest.name,
        );
    });

    it('checks a previous CLI by its own identity before installing the candidate', () => {
        const legacy = { name: '@iexexchanger/iex-ui-cli', private: true };
        expect(rejection(['--public'], publicManifest, { ...legacy, private: false })).toContain(
            'Expected a private CLI archive.',
        );
        expect(rejection([], legacy, { ...publicManifest, private: true })).toContain(
            'The public CLI cannot be private.',
        );
    });

    it('accepts a standalone npm CLI and rejects private settings and installer hooks', () => {
        expect(() => assertPublicCliManifest(publicManifest)).not.toThrow();
        for (const changes of [
            { private: true },
            { publishConfig: { access: 'restricted' } },
            { repository: { directory: 'packages/schema' } },
            { bin: { 'iex-ui': 'src/index.ts' } },
            { scripts: { postinstall: 'compile' } },
        ]) {
            expect(() => assertPublicCliManifest({ ...publicManifest, ...changes })).toThrow();
        }
    });

    it('requires the complete set of pinned runtime dependencies with no workspace links', () => {
        const { dependencies } = publicManifest;
        for (const changes of [
            { dependencies: { ...dependencies, extra: '1.2.3' } },
            { dependencies: { semver: dependencies.semver } },
            { dependencies: { '@iexexchanger/iex-ui-schema': '2.0.0' } },
            { dependencies: { ...dependencies, semver: 'workspace:*' } },
            { dependencies: { ...dependencies, semver: '^7.8.6' } },
            { optionalDependencies: { local: 'file:../shared' } },
            { devDependencies: { local: 'catalog:' } },
            { peerDependencies: { local: 'link:../shared' } },
        ]) {
            expect(() => assertPublicCliManifest({ ...publicManifest, ...changes })).toThrow();
        }
    });

    it('rejects identical archive bytes under different filenames as an upgrade', () => {
        const root = mkdtempSync(join(tmpdir(), 'iex-archive-input-'));
        try {
            const candidate = join(root, 'candidate.tgz');
            const previous = join(root, 'previous.tgz');
            writeFileSync(candidate, 'candidate');
            writeFileSync(previous, 'candidate');
            expect(() => archiveInputs(candidate, previous)).toThrow(/different/i);
            writeFileSync(previous, 'previous');
            const inputs = archiveInputs(candidate, previous);
            expect(inputs.previousSha256).not.toEqual(inputs.sha256);
            expect(archiveInputs(candidate).previousSha256).toBeNull();
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });

    it('detects writes outside the iEX lock and keeps the package manager cache out of comparisons', () => {
        const root = mkdtempSync(join(tmpdir(), 'iex-archive-consumer-'));
        try {
            mkdirSync(join(root, 'node_modules'));
            mkdirSync(join(root, '.iex-ui', 'bases'), { recursive: true });
            const before = consumerSnapshot(root);
            writeFileSync(join(root, 'node_modules', 'ignored'), 'dependency');
            expect(consumerSnapshot(root)).toEqual(before);
            writeFileSync(join(root, '.iex-ui', 'bases', 'new'), 'base');
            expect(consumerSnapshot(root)).not.toEqual(before);
            expect(consumerSnapshot(root, true)).toEqual(before);
            writeFileSync(join(root, 'package-lock.json'), 'changed');
            expect(consumerSnapshot(root, true)).not.toEqual(before);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });

    it('refuses to overwrite the previous verification result', () => {
        const root = mkdtempSync(join(tmpdir(), 'iex-archive-report-'));
        try {
            const path = join(root, 'evidence', 'version.json');
            recordVerification(path, { status: 'passed' });
            expect(() => recordVerification(path, { status: 'passed' })).toThrow(/exist/i);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
