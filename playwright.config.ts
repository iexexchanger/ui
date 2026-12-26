import { defineConfig, devices } from '@playwright/test';
import { isolatedFirefoxLaunchOptions } from './tests/browser/firefox-launch';
import { BROWSER_REPORT_SUITE_ENV, browserRunnerSettings } from './tests/browser/runner-settings';

const settings = browserRunnerSettings(process.argv, process.env);
// Workers reload the config with their own arguments. Pick the suite before starting them so
// reports and testInfo.outputPath use the same directory.
process.env[BROWSER_REPORT_SUITE_ENV] = settings.reportSuite;

export default defineConfig({
    testDir: './tests/e2e',
    fullyParallel: false,
    forbidOnly: Boolean(process.env['CI']),
    retries: process.env['CI'] ? 1 : 0,
    workers: 1,
    timeout: 45_000,
    expect: { timeout: 10_000 },
    reporter: [
        ['list'],
        ['html', { outputFolder: settings.htmlReport, open: 'never' }],
        ['json', { outputFile: settings.jsonReport }],
    ],
    outputDir: settings.outputDir,
    use: {
        baseURL: settings.baseURL,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
            testIgnore: '**/*-touch.spec.ts',
        },
        {
            name: 'firefox',
            use: { ...devices['Desktop Firefox'], launchOptions: isolatedFirefoxLaunchOptions() },
            testIgnore: '**/*-touch.spec.ts',
        },
        {
            name: 'webkit',
            use: { ...devices['Desktop Safari'] },
            testIgnore: '**/*-touch.spec.ts',
        },
        {
            name: 'mobile-chromium',
            use: { ...devices['Pixel 7'] },
            testMatch: '**/*-touch.spec.ts',
        },
        {
            name: 'mobile-webkit',
            use: { ...devices['iPhone 13'] },
            testMatch: '**/*-touch.spec.ts',
        },
        {
            name: 'tablet-webkit',
            use: { ...devices['iPad (gen 7)'] },
            testMatch: '**/controls-touch.spec.ts',
        },
    ],
    webServer: {
        ...settings.server,
        timeout: 180_000,
        // Playwright stops only the server it started. Give Node time to finish pending requests
        // before terminating the process group.
        gracefulShutdown: { signal: 'SIGTERM', timeout: 1_000 },
        stdout: 'ignore',
        stderr: 'pipe',
    },
});
