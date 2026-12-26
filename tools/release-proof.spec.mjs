import { execFileSync, spawnSync } from 'node:child_process';
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { verificationStages } from './verify-all.mjs';

/**
 * Exercise the real release entry point in a tiny isolated repository. Stub commands
 * inspect the report in between stages without building or modifying the checkout.
 * @param {string} action Failure mode requested from the fake package manager.
 */
function verifyFixture(action) {
    const root = mkdtempSync(join(tmpdir(), 'iex-ui-release-'));
    const command = join(root, 'manager.mjs');
    const directory = join(root, 'dist/verification');
    // A caller may be inside a Git hook with its own repository and index in the environment.
    const env = Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
    );
    try {
        mkdirSync(directory, { recursive: true });
        writeFileSync(join(directory, 'release.json'), JSON.stringify({ status: 'passed' }));
        mkdirSync(join(root, 'tools'));
        writeFileSync(join(root, '.gitignore'), 'dist/\n');
        writeFileSync(join(root, 'tools/verify-ssr.mjs'), '');
        writeFileSync(join(root, 'tools/export-registry.mjs'), '');
        writeFileSync(
            command,
            `
            import { linkSync, readFileSync, writeFileSync } from 'node:fs';
            const stage = process.argv[3];
            const mode = process.env.MODE;
            if (stage === 'consumers:verify') {
                // An in-place overwrite would also corrupt this link to the old checkpoint.
                linkSync('dist/verification/release.json', 'dist/checkpoint.json');
                if (mode === 'failure') process.exit(7);
                if (mode.startsWith('SIG')) {
                    const runner = JSON.parse(readFileSync('dist/checkpoint.json', 'utf8')).pid;
                    if (runner !== process.ppid || runner <= 1) process.exit(3);
                    setTimeout(() => process.exit(2), 1500);
                    process.kill(runner, mode);
                }
            }
            if (stage === 'performance:runtime' && mode === 'drift') {
                writeFileSync('unexpected.txt', 'change');
            }
        `,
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
                '--quiet',
                '-m',
                'Fixture',
            ],
            { cwd: root, env },
        );
        const result = spawnSync(process.execPath, [resolve('tools/verify-all.mjs'), '--release'], {
            cwd: root,
            env: {
                ...env,
                npm_execpath: command,
                UI_VERIFY_WORKERS: action === 'invalid' ? '5' : '1',
                MODE: action,
            },
            encoding: 'utf8',
            timeout: 20000,
        });
        return {
            pid: result.pid,
            status: result.status,
            stderr: result.stderr,
            checkpoint: existsSync(join(root, 'dist/checkpoint.json'))
                ? JSON.parse(readFileSync(join(root, 'dist/checkpoint.json'), 'utf8'))
                : null,
            report: JSON.parse(readFileSync(join(directory, 'release.json'), 'utf8')),
            files: readdirSync(directory),
        };
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
}

describe('Release verification checkpoints', () => {
    it('invalidates old evidence before validating worker settings', () => {
        const result = verifyFixture('invalid');
        expect(result.status).toBe(1);
        expect(result.stderr).toContain('UI_VERIFY_WORKERS');
        expect(result.report).toMatchObject({ status: 'failed', stages: [], activeStage: null });
    });

    it('retains successful stages and the failing stage in the report', () => {
        const result = verifyFixture('failure');
        const info = { pid: result.pid, activeStage: 'consumers:verify', stages: ['verify'] };
        expect(result.status).toBe(1);
        expect(result.checkpoint).toMatchObject({ ...info, status: 'running' });
        expect(result.report).toMatchObject({ ...info, status: 'failed' });
        expect(result.files).toEqual(['release.json']);
    });

    it.skipIf(process.platform === 'win32').each(['SIGINT', 'SIGTERM', 'SIGHUP'])(
        'leaves an interrupted release incomplete on %s',
        (signal) => {
            const result = verifyFixture(signal);
            expect(result.status).toBe(1);
            expect(result.stderr).toContain(signal);
            expect(result.report).toMatchObject({
                status: 'failed',
                activeStage: 'consumers:verify',
                stages: ['verify'],
            });
        },
    );

    it.each(['success', 'drift'])(
        'checks the revision after all commands on %s',
        (action) => {
            const result = verifyFixture(action);
            expect(result.status).toBe(action === 'success' ? 0 : 1);
            expect(result.report).toMatchObject({
                activeStage: null,
                stages: verificationStages('pnpm', '1', true).map((stage) => stage.name),
                status: action === 'success' ? 'passed' : 'failed',
            });
        },
        25000,
    );
});
