import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { browserRunnerSettings } from './runner-settings';

describe('browser runner settings', () => {
    it('development runs the installed Angular CLI through pnpm without the npm argument separator', () => {
        const settings = browserRunnerSettings([], {
            E2E_BASE_URL: 'http://127.0.0.1:5291/',
        });
        expect(settings.server.command).toBe(
            'pnpm exec ng serve verification --host 127.0.0.1 --port 5291 --live-reload false --hmr false',
        );
        expect(settings.server.env).toEqual({ PORT: '5291' });
    });

    it('production requires a dedicated server and passes PORT through the environment', () => {
        const settings = browserRunnerSettings([], {
            E2E_FIXTURE_BUILD: 'production',
            E2E_BASE_URL: 'http://127.0.0.1:5290/',
        });
        expect(settings.server.reuseExistingServer).toBe(false);
        expect(settings.server.command).toBe('node dist/apps/verification/server/server.mjs');
        expect(settings.server.env).toEqual({ PORT: '5290' });
        expect(settings.server.url).toBe('http://127.0.0.1:5290/contracts');
    });

    it('functional and performance runs keep separate JSON, HTML, and trace artifacts', () => {
        const functional = browserRunnerSettings(['--grep-invert', '@performance'], {});
        for (const args of [
            ['--grep', '@performance'],
            ['-g', '@performance'],
            ['--grep=@performance'],
            ['-g@performance'],
            ['tests/e2e/performance.spec.ts'],
            ['tests/e2e/performance.spec.ts:125'],
        ]) {
            const performance = browserRunnerSettings(args, {});
            expect(performance.jsonReport).not.toBe(functional.jsonReport);
            expect(performance.htmlReport).not.toBe(functional.htmlReport);
            expect(performance.outputDir).not.toBe(functional.outputDir);
        }
        expect(functional.jsonReport).toBe('dist/verification/e2e-summary.json');
    });

    it('explicit commands and report paths take precedence and CI never reuses a server', () => {
        const settings = browserRunnerSettings([], {
            CI: 'true',
            E2E_WEB_SERVER_COMMAND: 'node custom-server.mjs',
            E2E_JSON_REPORT: 'dist/custom-summary.json',
        });
        expect(settings.server.command).toBe('node custom-server.mjs');
        expect(settings.jsonReport).toBe('dist/custom-summary.json');
        expect(settings.server.reuseExistingServer).toBe(false);
        expect(browserRunnerSettings([], {}).server.reuseExistingServer).toBe(true);
    });

    it('workers keep the performance report path without the original CLI arguments', () => {
        const workerArguments = ['node', '/playwright/lib/worker/workerProcessEntry.js'];
        const npmWorker = browserRunnerSettings(workerArguments, {
            npm_lifecycle_event: 'e2e:performance',
        });
        const inheritedWorker = browserRunnerSettings(workerArguments, {
            IEX_UI_E2E_REPORT_SUITE: 'performance',
        });
        for (const settings of [npmWorker, inheritedWorker]) {
            expect(settings.jsonReport).toBe('dist/verification/performance-summary.json');
            expect(settings.htmlReport).toBe('dist/playwright-report/performance');
            expect(settings.outputDir).toBe('dist/test-results/performance');
        }
    });

    it('the inherited suite preserves the runner’s choice when the config reloads', () => {
        const settings = browserRunnerSettings(['--grep', '@performance'], {
            IEX_UI_E2E_REPORT_SUITE: 'functional',
            npm_lifecycle_event: 'e2e:performance',
        });
        expect(settings.jsonReport).toBe('dist/verification/e2e-summary.json');
        expect(settings.htmlReport).toBe('dist/playwright-report/functional');
        expect(settings.outputDir).toBe('dist/test-results/e2e');
    });

    it('Playwright workers write fresh, separate reports for direct CLI runs', () => {
        const repository = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
        const directory = mkdtempSync(join(tmpdir(), 'iex-ui-runner-settings-'));
        const testDirectory = join(directory, 'tests');
        const configuration = join(directory, 'playwright.config.ts');
        mkdirSync(testDirectory);
        const environment: NodeJS.ProcessEnv = { ...process.env };
        delete environment['npm_lifecycle_event'];
        delete environment['IEX_UI_E2E_REPORT_SUITE'];
        delete environment['E2E_JSON_REPORT'];
        for (const key of Object.keys(environment)) {
            if (
                key.startsWith('PLAYWRIGHT_JSON_OUTPUT_') ||
                key.startsWith('PLAYWRIGHT_HTML_OUTPUT_')
            ) {
                delete environment[key];
            }
        }

        try {
            writeFileSync(join(directory, 'package.json'), JSON.stringify({ type: 'module' }));
            writeFileSync(
                configuration,
                `
                import config from ${JSON.stringify(pathToFileURL(join(repository, 'playwright.config.ts')).href)};
                import { resolve } from 'node:path';
                const destination = ${JSON.stringify(directory)};
                export default {
                    ...config,
                    testDir: ${JSON.stringify(testDirectory)},
                    webServer: undefined,
                    projects: [{ name: 'runner-regression' }],
                    outputDir: resolve(destination, config.outputDir),
                    reporter: config.reporter.map(([name, options]) => [name, options ? {
                        ...options,
                        ...(options.outputFile ? { outputFile: resolve(destination, options.outputFile) } : {}),
                        ...(options.outputFolder ? { outputFolder: resolve(destination, options.outputFolder) } : {}),
                    } : undefined]),
                };
            `,
            );
            writeFileSync(
                join(testDirectory, 'selection.spec.ts'),
                `
                import { test, expect } from ${JSON.stringify(pathToFileURL(join(repository, 'node_modules/@playwright/test/index.mjs')).href)};
                import { mkdir, writeFile } from 'node:fs/promises';
                import { dirname, resolve } from 'node:path';
                for (const suite of ['functional', 'performance']) {
                    test('report selection ' + suite + (suite === 'performance' ? ' @performance' : ''), async ({}, info) => {
                        const expectedDirectory = resolve(${JSON.stringify(directory)}, 'dist/test-results', suite === 'performance' ? 'performance' : 'e2e');
                        expect(info.project.outputDir).toBe(expectedDirectory);
                        const proof = info.outputPath('worker-output.txt');
                        await mkdir(dirname(proof), { recursive: true });
                        await writeFile(proof, suite);
                    });
                }
            `,
            );

            const performanceJson = join(directory, 'dist/verification/performance-summary.json');
            const functionalJson = join(directory, 'dist/verification/e2e-summary.json');
            let recordedPerformance = '';
            for (const suite of ['performance', 'functional'] as const) {
                const result = spawnSync(
                    process.execPath,
                    [
                        join(repository, 'node_modules/@playwright/test/cli.js'),
                        'test',
                        '--config',
                        configuration,
                        suite === 'performance' ? '--grep' : '--grep-invert',
                        '@performance',
                    ],
                    {
                        cwd: repository,
                        env: environment,
                        encoding: 'utf8',
                        timeout: 15_000,
                    },
                );
                expect(result.error).toBeUndefined();
                expect(result.status, result.stdout + result.stderr).toBe(0);
                const reportPath = suite === 'performance' ? performanceJson : functionalJson;
                const report: unknown = JSON.parse(readFileSync(reportPath, 'utf8'));
                expect(report).toMatchObject({ stats: { expected: 1, unexpected: 0 } });
                expect(
                    existsSync(join(directory, 'dist/playwright-report', suite, 'index.html')),
                ).toBe(true);
                if (suite === 'performance') {
                    recordedPerformance = readFileSync(performanceJson, 'utf8');
                    expect(existsSync(functionalJson)).toBe(false);
                } else {
                    expect(readFileSync(performanceJson, 'utf8')).toBe(recordedPerformance);
                }
            }
        } finally {
            rmSync(directory, { recursive: true, force: true });
        }
    }, 35_000);
});
