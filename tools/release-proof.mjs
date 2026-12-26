// @ts-check
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
    existsSync,
    lstatSync,
    mkdirSync,
    readFileSync,
    renameSync,
    rmSync,
    writeFileSync,
} from 'node:fs';

/**
 * Bind a local report to the tested sources, including new registry files and the
 * resolved lockfile. Neither private file contents nor absolute paths enter the report.
 */
export function captureRevision() {
    const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    const names = execFileSync(
        'git',
        ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
        { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    );
    const paths = new Set(names.split('\0').filter(Boolean));
    paths.add('pnpm-lock.yaml');
    const hash = createHash('sha256');
    for (const name of [...paths].sort()) {
        if (!existsSync(name) || !lstatSync(name).isFile()) continue;
        const contents = readFileSync(name);
        hash.update(JSON.stringify([name, contents.length])).update(contents);
    }
    const dirty = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).length > 0;
    return { revision, dirty, digest: hash.digest('hex') };
}

/**
 * Publish complete checkpoints through an atomic rename within the report directory.
 * If the runner is killed, the last valid document identifies the runner and the
 * unconfirmed stage. A running checkpoint never represents a successful release.
 * @param {ReturnType<typeof captureRevision>} source Immutable revision under review.
 * @param {'running'|'failed'|'passed'} status Outcome of the complete ordered pipeline.
 * @param {readonly string[]} stages Checks that exited successfully in this run.
 * @param {string | null} [activeStage] Stage in progress or the stage that failed.
 */
export function writeReleaseReport(source, status, stages, activeStage = null) {
    if (status === 'passed' && (activeStage !== null || !stages.length))
        throw new Error('Cannot approve an incomplete verification run.');
    const directory = 'dist/verification';
    mkdirSync(directory, { recursive: true });
    const report = {
        ...source,
        status,
        pid: process.pid,
        activeStage,
        stages,
        updated: new Date().toISOString(),
        node: process.version,
        snapshots: process.env['QUALITY_COMPARE'] === '1' ? 'compare' : 'capture',
        physicalDevices: 'unverified',
        screenReaders: 'unverified',
    };
    const temporary = `${directory}/.release-${randomUUID()}.tmp`;
    try {
        writeFileSync(temporary, JSON.stringify(report, null, 2) + '\n', {
            flag: 'wx',
            mode: 0o600,
            flush: true,
        });
        renameSync(temporary, directory + '/release.json');
    } finally {
        rmSync(temporary, { force: true });
    }
}
