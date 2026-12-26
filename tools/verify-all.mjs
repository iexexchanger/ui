import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** @typedef {{ name: string, command: string, args: string[] }} VerificationStage */

/**
 * Runs browser checks and gallery budgets against the same verified production build. Check the
 * static export against the source registry before finishing. Launch a JavaScript npm_execpath
 * with the current Node executable or a native pnpm directly. Pass arguments without a shell to
 * preserve spaces in paths.
 * @param {string} packageManagerCli Absolute path to the running package manager.
 * @param {string} [workers] Optional concurrency for isolated builds and fixture interactions.
 * @throws {Error} When the requested worker count exceeds the consumer runner's limits.
 * @returns {VerificationStage[]} Ordered checks for a single production build.
 */
export function verificationStages(packageManagerCli, workers) {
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
    ];
}

/**
 * Stop at the first failed stage to preserve its report. Forward signals only to the process group
 * created for that stage, including its workers. On Windows, pass only the stage PID to taskkill.
 * @param {VerificationStage[]} stages
 * @param {NodeJS.ProcessEnv} env
 * @param {'inherit' | 'ignore'} [stdio]
 */
export async function runVerificationStages(stages, env, stdio = 'inherit') {
    /** @type {import('node:child_process').ChildProcess | undefined} */
    let activeChild;
    /** @type {NodeJS.Signals | undefined} */
    let interrupted;
    /** @param {NodeJS.Signals} signal */
    const interrupt = (signal) => {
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
                process.kill(-activeChild.pid, signal === 'SIGTERM' ? 'SIGINT' : signal);
            } catch (error) {
                // The group may have exited just as the signal arrived.
                if (!(error instanceof Error) || !('code' in error) || error.code !== 'ESRCH')
                    throw error;
            }
        }
    };
    const sigint = () => interrupt('SIGINT');
    const sigterm = () => interrupt('SIGTERM');
    process.on('SIGINT', sigint);
    process.on('SIGTERM', sigterm);
    try {
        for (const stage of stages) {
            if (interrupted) throw new Error(`Verification interrupted by ${interrupted}.`);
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
        }
    } finally {
        process.off('SIGINT', sigint);
        process.off('SIGTERM', sigterm);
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
    const stages = verificationStages(packageManagerCli, process.env['UI_VERIFY_WORKERS']);
    await runVerificationStages(stages, {
        ...process.env,
        E2E_FIXTURE_BUILD: 'production',
        E2E_SHOWCASE_BUILD: 'production',
    });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    await main().catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
}
