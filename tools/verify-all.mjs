import { captureRevision, writeReleaseReport } from './release-proof.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** @typedef {{ name: string, command: string, args: string[] }} VerificationStage */

/**
 * Runs browser checks and gallery budgets against the same verified production build. Check the
 * static export against the source registry before finishing. Release checks also exercise
 * installed blocks in a separate Angular consumer. Launch a JavaScript npm_execpath
 * with the current Node executable or a native pnpm directly. Pass arguments without a shell to
 * preserve spaces in paths.
 * @param {string} packageManagerCli Absolute path to the running package manager.
 * @param {string} [workers] Optional concurrency for isolated builds and fixture interactions.
 * @param {boolean} [release] Check documentation, optional features and visual evidence too.
 * @throws {Error} When the requested worker count exceeds the consumer runner's limits.
 * @returns {VerificationStage[]} Ordered checks for a single production build.
 */
export function verificationStages(packageManagerCli, workers, release = false) {
    if (workers !== undefined && !/^[1-4]$/.test(workers)) {
        throw new Error('UI_VERIFY_WORKERS must be an integer from 1 to 4.');
    }
    const browserArgs = workers ? ['--workers', workers] : [];
    const javascriptEntry = /\.[cm]?js$/i.test(packageManagerCli);
    /**
     * Use the same package manager executable at every stage.
     * @param {string} name Root package.json script.
     * @param {string[]} [args] Additional script arguments.
     * @returns {VerificationStage} Command and arguments ready to run without shell quoting.
     */
    const script = (name, args = []) => ({
        name,
        command: javascriptEntry ? process.execPath : packageManagerCli,
        args: [...(javascriptEntry ? [packageManagerCli] : []), 'run', name, ...args],
    });
    return [
        script('verify'),
        script('consumers:verify', workers ? ['--concurrency', workers] : []),
        script('verification:build'),
        script('integrations:check', ['--stats', 'dist/apps/verification/browser-stats.json']),
        script('e2e', browserArgs),
        {
            name: 'SSR/hydration',
            command: process.execPath,
            args: ['tools/verify-ssr.mjs'],
        },
        script('e2e:performance'),
        script('registry:export'),
        {
            name: 'registry:export:check',
            command: process.execPath,
            args: ['tools/export-registry.mjs', '--check'],
        },
        script('performance:imports'),
        script('performance:showcase'),
        // The gallery drives all chart variants in one page under a shared time budget.
        script('e2e:showcase'),
        ...(release
            ? [
                  'adaptive:report',
                  'i18n:report',
                  'icons:verify',
                  'blocks:verify',
                  'quality:examples',
                  'sdk:verify',
                  'docs:verify',
                  'quality:pilot',
                  'performance:runtime',
              ].map((name) => script(name))
            : []),
    ];
}

/**
 * Stop at the first failed stage to preserve its report. Forward signals only to the process group
 * created for that stage, including its workers. On Windows, pass only the stage PID to taskkill.
 * @param {VerificationStage[]} stages
 * @param {NodeJS.ProcessEnv} env
 * @param {'inherit' | 'ignore'} [stdio]
 * @param {(activeStage: string | null) => void} [checkpoint] Report the stage before launching it
 * and null only after a successful exit. A failed stage remains the last active stage.
 */
export async function runVerificationStages(stages, env, stdio = 'inherit', checkpoint) {
    /** @type {import('node:child_process').ChildProcess | undefined} */
    let activeChild;
    /** @type {NodeJS.Signals | undefined} */
    let interrupted;
    /**
     * Forward the first cancellation to the active process tree and keep the original
     * cause when the parent shell also sends a termination signal.
     * @param {NodeJS.Signals} signal Cancellation received by the runner.
     */
    const interrupt = (signal) => {
        if (interrupted) return;
        interrupted = signal;
        if (!activeChild?.pid) return;
        if (process.platform === 'win32') {
            spawnSync('taskkill', ['/PID', String(activeChild.pid), '/T', '/F'], {
                stdio: 'ignore',
            });
        } else {
            try {
                // Playwright runs teardown on SIGINT. A direct SIGTERM would leave its webServer
                // group running. Preserve the original cancellation reason and interrupt the stage
                // gracefully so it closes detached browsers and servers.
                process.kill(-activeChild.pid, 'SIGINT');
            } catch (error) {
                // The group may have exited just as the signal arrived.
                if (!(error instanceof Error) || !('code' in error) || error.code !== 'ESRCH')
                    throw error;
            }
        }
    };
    process.on('SIGINT', interrupt);
    process.on('SIGTERM', interrupt);
    process.on('SIGHUP', interrupt);
    try {
        for (const stage of stages) {
            if (interrupted) throw new Error(`Verification interrupted by ${interrupted}.`);
            checkpoint?.(stage.name);
            if (stdio === 'inherit') console.log(`\nRunning ${stage.name}`);
            await new Promise((accept, reject) => {
                activeChild = spawn(stage.command, stage.args, {
                    env,
                    stdio,
                    shell: false,
                    detached: process.platform !== 'win32',
                });
                activeChild.once('error', reject);
                activeChild.once('exit', (code, signal) => {
                    if (code === 0 && !interrupted) {
                        accept(undefined);
                    } else {
                        reject(
                            new Error(
                                `Verification stage ${stage.name} exited with ${interrupted ?? signal ?? code}.`,
                            ),
                        );
                    }
                });
            });
            activeChild = undefined;
            checkpoint?.(null);
        }
    } finally {
        process.off('SIGINT', interrupt);
        process.off('SIGTERM', interrupt);
        process.off('SIGHUP', interrupt);
    }
}

/**
 * Runs the production fixture with the active pnpm. Outside a package manager lifecycle, avoid
 * selecting an arbitrary CLI from PATH.
 * @returns {Promise<void>} Settles after the last stage or the first failure.
 */
async function main() {
    const packageManagerCli = process.env['npm_execpath'];
    if (!packageManagerCli)
        throw new Error('Run the full verification suite with pnpm run verify:all.');
    const release = process.argv.includes('--release');
    const source = release ? captureRevision() : null;
    /** @type {string[]} */
    const completed = [];
    /** @type {string | null} */
    let activeStage = null;
    /**
     * Keep the last incomplete stage visible even on spawn errors. Only a child's
     * confirmed successful exit moves its name into the completed list.
     * @param {string | null} next Name before launch or null after success.
     */
    function checkpoint(next) {
        if (next === null && activeStage !== null) completed.push(activeStage);
        activeStage = next;
        if (source) writeReleaseReport(source, 'running', completed, activeStage);
    }
    if (source) checkpoint(null);
    try {
        const stages = verificationStages(
            packageManagerCli,
            process.env['UI_VERIFY_WORKERS'],
            release,
        );
        await runVerificationStages(
            stages,
            {
                ...process.env,
                E2E_FIXTURE_BUILD: 'production',
                E2E_SHOWCASE_BUILD: 'production',
            },
            'inherit',
            source ? checkpoint : undefined,
        );
        if (source) {
            if (
                completed.length !== stages.length ||
                stages.some((stage, index) => completed[index] !== stage.name)
            )
                throw new Error('Release verification is incomplete.');
            const after = captureRevision();
            if (source.digest !== after.digest || source.revision !== after.revision)
                throw new Error('Sources changed during release verification.');
            writeReleaseReport(source, 'passed', completed);
        }
    } catch (error) {
        if (source) writeReleaseReport(source, 'failed', completed, activeStage);
        throw error;
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    await main().catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
}
