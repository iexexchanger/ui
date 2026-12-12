/**
 * Internal marker that passes the report choice from the runner to workers. Playwright reloads the
 * config in each worker with a different process.argv.
 */
export const BROWSER_REPORT_SUITE_ENV = 'IEX_UI_E2E_REPORT_SUITE';

/**
 * Separates functional test artifacts from performance measurements.
 */
export type BrowserReportSuite = 'functional' | 'performance';

/**
 * Pairs report paths with the verification server configuration. Workers inherit reportSuite to
 * choose artifact locations without filtering tests.
 */
export interface BrowserRunnerSettings {
    readonly reportSuite: BrowserReportSuite;
    readonly baseURL: string;
    readonly jsonReport: string;
    readonly htmlReport: string;
    readonly outputDir: string;
    readonly server: {
        readonly command: string;
        readonly url: string;
        readonly env: { readonly PORT: string };
        readonly reuseExistingServer: boolean;
    };
}

/**
 * Selects the build, server, and report paths without launching a browser. The inherited marker
 * survives config reloads. When CLI arguments are unavailable, pnpm’s npm_lifecycle_event
 * identifies the performance command.
 *
 * @param args Arguments for the current runner or worker process.
 * @param env Launch environment with fixture settings and the inherited suite.
 * @returns Matching report and verification server settings.
 */
export function browserRunnerSettings(
    args: readonly string[],
    env: Readonly<Record<string, string | undefined>>,
): BrowserRunnerSettings {
    const performanceArguments = args.some(
        (argument, index) =>
            ((argument === '--grep' || argument === '-g') &&
                (args[index + 1] ?? '').includes('@performance')) ||
            (argument.startsWith('--grep=') && argument.includes('@performance')) ||
            (argument.startsWith('-g') && argument.slice(2).includes('@performance')) ||
            /(?:^|[/\\])performance\.spec\.[cm]?[jt]s(?::\d+(?::\d+)?)?$/.test(argument),
    );
    const inheritedSuite = env[BROWSER_REPORT_SUITE_ENV];
    let reportSuite: BrowserReportSuite = 'functional';
    if (inheritedSuite === 'functional' || inheritedSuite === 'performance') {
        reportSuite = inheritedSuite;
    } else if (performanceArguments || env['npm_lifecycle_event'] === 'e2e:performance') {
        reportSuite = 'performance';
    }
    const performanceRun = reportSuite === 'performance';
    const production = env['E2E_FIXTURE_BUILD'] === 'production';
    const baseURL = (env['E2E_BASE_URL'] ?? 'http://127.0.0.1:4280').replace(/\/$/, '');
    const parsedURL = new URL(baseURL);
    const port = parsedURL.port || (parsedURL.protocol === 'https:' ? '443' : '80');

    return {
        reportSuite,
        baseURL,
        jsonReport:
            env['E2E_JSON_REPORT'] ??
            `dist/verification/${performanceRun ? 'performance' : 'e2e'}-summary.json`,
        htmlReport: `dist/playwright-report/${performanceRun ? 'performance' : 'functional'}`,
        outputDir: `dist/test-results/${performanceRun ? 'performance' : 'e2e'}`,
        server: {
            command:
                env['E2E_WEB_SERVER_COMMAND'] ??
                (production
                    ? 'node dist/apps/verification/server/server.mjs'
                    : `pnpm exec ng serve verification --host 127.0.0.1 --port ${port} --live-reload false --hmr false`),
            url: `${baseURL}/contracts`,
            // Pass PORT through the environment to avoid POSIX-only shell syntax.
            env: { PORT: port },
            // A development server on the same port could otherwise produce a passing result
            // labeled as a production measurement.
            reuseExistingServer: !production && !env['CI'],
        },
    };
}
