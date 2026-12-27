import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'node:net';
import { runVerificationStages, verificationStages } from './verify-all.mjs';

describe('Sequential child processes during full verification', () => {
    it('checks the production dependency graph before starting browsers and validates the static export', () => {
        const stages = verificationStages('pnpm');
        const names = stages.map((stage) => stage.name);
        const fixture = names.indexOf('verification:build');
        expect(fixture).toBeGreaterThan(0);
        expect(stages[fixture + 1]).toEqual({
            name: 'integrations:check',
            command: 'pnpm',
            args: [
                'run',
                'integrations:check',
                '--stats',
                'dist/apps/verification/browser-stats.json',
            ],
        });
        expect(names.indexOf('e2e')).toBeGreaterThan(fixture + 1);
        const exportIndex = names.indexOf('registry:export');
        expect(exportIndex).toBeGreaterThan(names.indexOf('verify'));
        expect(stages[exportIndex]).toEqual({
            name: 'registry:export',
            command: 'pnpm',
            args: ['run', 'registry:export'],
        });
        expect(stages[exportIndex + 1]).toEqual({
            name: 'registry:export:check',
            command: process.execPath,
            args: ['tools/export-registry.mjs', '--check'],
        });
    });

    it('keeps the release checks on the same production reports and includes the docs website', () => {
        const ordinary = verificationStages('pnpm');
        const stages = verificationStages('pnpm', undefined, true);
        expect(stages.slice(0, ordinary.length)).toEqual(ordinary);
        expect(stages.slice(ordinary.length).map((stage) => stage.name)).toEqual([
            'adaptive:report',
            'i18n:report',
            'icons:verify',
            'blocks:verify',
            'quality:examples',
            'sdk:verify',
            'docs:verify',
            'quality:pilot',
            'performance:runtime',
        ]);
    });

    it('bounds workers without parallelizing the gallery or performance measurements', () => {
        const stages = verificationStages('pnpm', '4');
        expect(stages.find((stage) => stage.name === 'consumers:verify')?.args).toEqual([
            'run',
            'consumers:verify',
            '--concurrency',
            '4',
        ]);
        expect(stages.find((stage) => stage.name === 'e2e')?.args).toEqual([
            'run',
            'e2e',
            '--workers',
            '4',
        ]);
        for (const name of ['e2e:performance', 'e2e:showcase']) {
            expect(stages.find((stage) => stage.name === name)?.args).toEqual(['run', name]);
        }
        expect(verificationStages('pnpm').find((stage) => stage.name === 'e2e')?.args).toEqual([
            'run',
            'e2e',
        ]);
        for (const value of ['0', '-1', '5', '1.5', '--help']) {
            expect(() => verificationStages('pnpm', value)).toThrow('UI_VERIFY_WORKERS');
        }
    });

    it('checks import sizes and built routes after the showcase build', () => {
        const stages = verificationStages('pnpm').map((stage) => stage.name);
        for (const budget of ['performance:imports', 'performance:showcase']) {
            expect(stages.indexOf(budget)).toBeGreaterThan(stages.indexOf('verify'));
            expect(stages.indexOf(budget)).toBeLessThan(stages.indexOf('e2e:showcase'));
        }
    });

    it('runs native pnpm directly and preserves arguments and paths with spaces', () => {
        const executable = join(tmpdir(), 'iex manager with spaces', 'pnpm');
        const stages = verificationStages(executable);
        expect(stages[0]).toEqual({
            name: 'verify',
            command: executable,
            args: ['run', 'verify'],
        });
        expect(stages[3]).toEqual({
            name: 'integrations:check',
            command: executable,
            args: [
                'run',
                'integrations:check',
                '--stats',
                'dist/apps/verification/browser-stats.json',
            ],
        });
        expect(stages[4]).toEqual({
            name: 'e2e',
            command: executable,
            args: ['run', 'e2e'],
        });
        expect(stages.at(-1)).toEqual({
            name: 'e2e:showcase',
            command: executable,
            args: ['run', 'e2e:showcase'],
        });
    });

    it('launches the package manager JavaScript entry point with the current Node executable', () => {
        const executable = join(tmpdir(), 'iex manager with spaces', 'pnpm.cjs');
        expect(verificationStages(executable)[0]).toEqual({
            name: 'verify',
            command: process.execPath,
            args: [executable, 'run', 'verify'],
        });
    });

    it.skipIf(process.platform === 'win32')(
        'SIGTERM runs Playwright teardown and stops its detached web server',
        async () => {
            const root = await mkdtemp(join(tmpdir(), "iex-ui-playwright-signal-' "));
            const marker = join(root, 'test.started');
            const pidFile = join(root, 'server.pid');
            const terminated = join(root, 'server.terminated');
            const forbidden = join(root, 'later.started');
            const reservation = createServer();
            reservation.listen(0, '127.0.0.1');
            await once(reservation, 'listening');
            const address = reservation.address();
            if (!address || typeof address === 'string')
                throw new Error('No temporary port was assigned.');
            const port = address.port;
            await new Promise((resolve) => reservation.close(resolve));
            /** @type {import('node:child_process').ChildProcess | undefined} */
            let runner;
            /** @type {number | undefined} */
            let serverPid;
            let stderr = '';
            try {
                // Exercise the real Playwright webServer plugin in Node without opening browsers
                // or using the production fixture.
                await symlink(resolve('node_modules'), join(root, 'node_modules'), 'dir');
                const serverPath = join(root, 'server.cjs');
                await writeFile(
                    serverPath,
                    `
                    const fs = require('node:fs');
                    const server = require('node:http').createServer((request, response) => response.end('ready'));
                    server.listen(${port}, '127.0.0.1', () => fs.writeFileSync('server.pid', String(process.pid)));
                    process.on('SIGTERM', () => {
                        fs.writeFileSync('server.terminated', 'SIGTERM');
                        server.close(() => process.exit(0));
                    });
                `,
                );
                await writeFile(
                    join(root, 'probe.spec.mjs'),
                    `
                    import {test} from '@playwright/test';
                    import {writeFileSync} from 'node:fs';
                    test('controlled cancellation', async () => {
                        writeFileSync('test.started', 'ready');
                        await new Promise(resolve => setTimeout(resolve, 30000));
                    });
                `,
                );
                const configuration = join(root, 'playwright.config.mjs');
                // Playwright runs webServer.command through a shell. Exercise POSIX quoting with a
                // temporary path containing both a space and a single quote.
                /** @param {string} value */
                const shellQuote = (value) => `'${value.replaceAll("'", "'\\''")}'`;
                await writeFile(
                    configuration,
                    `export default ${JSON.stringify({
                        testDir: root,
                        testMatch: 'probe.spec.mjs',
                        reporter: 'list',
                        outputDir: join(root, 'results'),
                        workers: 1,
                        webServer: {
                            command: `${shellQuote(process.execPath)} ${shellQuote(serverPath)}`,
                            cwd: root,
                            url: `http://127.0.0.1:${port}`,
                            reuseExistingServer: false,
                            gracefulShutdown: { signal: 'SIGTERM', timeout: 1000 },
                        },
                    })};`,
                );
                const stages = [
                    {
                        name: 'real Playwright',
                        command: process.execPath,
                        args: [
                            resolve('node_modules/@playwright/test/cli.js'),
                            'test',
                            '--config',
                            configuration,
                        ],
                    },
                    {
                        name: 'later stage',
                        command: process.execPath,
                        args: [
                            '-e',
                            'require("node:fs").writeFileSync(process.argv[1],"unexpected")',
                            forbidden,
                        ],
                    },
                ];
                const moduleUrl = pathToFileURL(resolve('tools/verify-all.mjs')).href;
                const source = `import {runVerificationStages} from ${JSON.stringify(moduleUrl)};await runVerificationStages(${JSON.stringify(stages)},process.env,'ignore').catch(()=>{process.exitCode=1});`;
                runner = spawn(process.execPath, ['--input-type=module', '-e', source], {
                    cwd: root,
                    stdio: ['ignore', 'ignore', 'pipe'],
                });
                runner.stderr?.on('data', (chunk) => {
                    stderr += chunk.toString();
                });
                const exit = once(runner, 'exit');
                let ready = false;
                for (let attempt = 0; attempt < 750 && !ready; attempt++) {
                    try {
                        serverPid = Number(await readFile(pidFile, 'utf8'));
                        await readFile(marker);
                        ready = true;
                    } catch {
                        await delay(20);
                    }
                }
                if (!ready) throw new Error(`Playwright failed to start: ${stderr}`);
                runner.kill('SIGTERM');
                expect((await exit)[0]).toBe(1);
                expect(await readFile(terminated, 'utf8')).toBe('SIGTERM');
                await expect(
                    fetch(`http://127.0.0.1:${port}`, { signal: AbortSignal.timeout(500) }),
                ).rejects.toThrow();
                await expect(readFile(forbidden)).rejects.toMatchObject({ code: 'ENOENT' });
            } finally {
                // Clean up only processes whose arguments contain the unique test path.
                for (const pid of [runner?.pid, serverPid]) {
                    if (!pid) continue;
                    try {
                        const command = execFileSync('ps', ['-p', String(pid), '-o', 'args='], {
                            encoding: 'utf8',
                        });
                        if (command.includes(root)) process.kill(pid, 'SIGKILL');
                    } catch {
                        /* The process has already exited. */
                    }
                }
                await rm(root, { recursive: true, force: true });
            }
        },
        30_000,
    );

    it.skipIf(process.platform === 'win32')(
        'SIGTERM stops the entire worker process group',
        async () => {
            const root = await mkdtemp(join(tmpdir(), 'iex-ui-verify-signal-'));
            const ready = join(root, 'workers.json');
            const forbidden = join(root, 'must-not-start');
            const grandchildCode =
                'require("node:fs").writeFileSync(process.argv[1], JSON.stringify({worker:process.pid,parent:Number(process.argv[2])}));setInterval(()=>{},1000)';
            const childCode = `require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(grandchildCode)},process.argv[1],String(process.pid)],{stdio:'ignore'});setInterval(()=>{},1000)`;
            const stages = [
                {
                    name: 'nested workers',
                    command: process.execPath,
                    args: ['-e', childCode, ready],
                },
                {
                    name: 'later stage',
                    command: process.execPath,
                    args: [
                        '-e',
                        'require("node:fs").writeFileSync(process.argv[1],"unexpected")',
                        forbidden,
                    ],
                },
            ];
            const moduleUrl = pathToFileURL(resolve('tools/verify-all.mjs')).href;
            const source = `import {runVerificationStages} from ${JSON.stringify(moduleUrl)};await runVerificationStages(${JSON.stringify(stages)},process.env,'ignore').catch(()=>{process.exitCode=1});`;
            const runner = spawn(process.execPath, ['--input-type=module', '-e', source], {
                stdio: ['ignore', 'ignore', 'pipe'],
            });
            let stderr = '';
            runner.stderr.on('data', (chunk) => {
                stderr += chunk.toString();
            });
            const exit = once(runner, 'exit');
            /** @type {{worker: number, parent: number} | undefined} */
            let workers;
            /** @param {number} pid */
            function alive(pid) {
                try {
                    process.kill(pid, 0);
                    return true;
                } catch {
                    return false;
                }
            }
            try {
                for (let attempts = 0; attempts < 250 && !workers; attempts++) {
                    try {
                        workers = JSON.parse(await readFile(ready, 'utf8'));
                    } catch {
                        await delay(20);
                    }
                }
                if (!workers) throw new Error(`The workload failed to start: ${stderr}`);
                runner.kill('SIGTERM');
                expect((await exit)[0]).toBe(1);
                for (let attempts = 0; attempts < 250 && alive(workers.worker); attempts++)
                    await delay(20);
                expect(alive(workers.worker)).toBe(false);
                await expect(readFile(forbidden)).rejects.toMatchObject({ code: 'ENOENT' });
            } finally {
                // Even on failure, clean up only processes owned by this test. Check the unique
                // directory in argv to avoid signaling a reused PID.
                for (const pid of [runner.pid, workers?.parent, workers?.worker]) {
                    if (!pid || !alive(pid)) continue;
                    try {
                        const command = execFileSync('ps', ['-p', String(pid), '-o', 'args='], {
                            encoding: 'utf8',
                        });
                        if (command.includes(root)) process.kill(pid, 'SIGKILL');
                    } catch {
                        /* The process has already exited. */
                    }
                }
                await rm(root, { recursive: true, force: true });
            }
        },
        15_000,
    );

    it('passes the production environment and paths with spaces without invoking a shell', async () => {
        const root = await mkdtemp(join(tmpdir(), 'iex-ui-verify-all-'));
        const output = join(root, 'result with spaces.json');
        try {
            await runVerificationStages(
                [
                    {
                        name: 'fixture',
                        command: process.execPath,
                        args: [
                            '-e',
                            'require("node:fs").writeFileSync(process.argv[1], JSON.stringify({build:process.env.E2E_FIXTURE_BUILD}))',
                            output,
                        ],
                    },
                ],
                { ...process.env, E2E_FIXTURE_BUILD: 'production' },
                'ignore',
            );
            expect(JSON.parse(await readFile(output, 'utf8'))).toEqual({ build: 'production' });
        } finally {
            await rm(root, { recursive: true, force: true });
        }
    });

    it('stops subsequent stages on failure and removes signal handlers', async () => {
        const root = await mkdtemp(join(tmpdir(), 'iex-ui-verify-all-'));
        const output = join(root, 'must-not-exist');
        const listeners = ['SIGINT', 'SIGTERM', 'SIGHUP'].map((signal) =>
            process.listenerCount(signal),
        );
        try {
            await expect(
                runVerificationStages(
                    [
                        {
                            name: 'failed build',
                            command: process.execPath,
                            args: ['-e', 'process.exit(23)'],
                        },
                        {
                            name: 'later build',
                            command: process.execPath,
                            args: [
                                '-e',
                                'require("node:fs").writeFileSync(process.argv[1], "unexpected")',
                                output,
                            ],
                        },
                    ],
                    process.env,
                    'ignore',
                ),
            ).rejects.toThrow('failed build');
            await expect(readFile(output)).rejects.toMatchObject({ code: 'ENOENT' });
            expect(
                ['SIGINT', 'SIGTERM', 'SIGHUP'].map((signal) => process.listenerCount(signal)),
            ).toEqual(listeners);
        } finally {
            await rm(root, { recursive: true, force: true });
        }
    });
});
