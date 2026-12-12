import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { isolatedFirefoxLaunchOptions } from '../browser/firefox-launch';

const root = new URL('../../', import.meta.url);
const production = process.env['E2E_SHOWCASE_BUILD'] === 'production';

/**
 * Runs the public showcase with production Angular settings independently of the SSR fixture.
 * Dedicated ports and reports prevent accidental testing of the verification app.
 */
export default defineConfig({
    testDir: '.',
    testMatch: '**/*.spec.ts',
    fullyParallel: false,
    workers: 1,
    retries: 0,
    forbidOnly: Boolean(process.env['CI']),
    timeout: 45_000,
    expect: { timeout: 10_000 },
    outputDir: fileURLToPath(new URL('dist/test-results/showcase/', root)),
    reporter: [
        ['list'],
        [
            'json',
            { outputFile: fileURLToPath(new URL('dist/verification/showcase-summary.json', root)) },
        ],
        [
            'html',
            {
                outputFolder: fileURLToPath(new URL('dist/showcase-playwright-report/', root)),
                open: 'never',
            },
        ],
    ],
    use: {
        baseURL: 'http://127.0.0.1:4282',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        {
            name: 'firefox',
            use: { ...devices['Desktop Firefox'], launchOptions: isolatedFirefoxLaunchOptions() },
        },
        { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    ],
    webServer: {
        // CI serves the verified dist directly so another build cannot change files between
        // resource measurements and behavior checks.
        cwd: fileURLToPath(root),
        command: production
            ? 'pnpm exec vite preview --outDir dist/apps/app/browser --host 127.0.0.1 --port 4282 --strictPort'
            : 'pnpm exec ng serve app --configuration production --host 127.0.0.1 --port 4282 --live-reload false --hmr false',
        url: 'http://127.0.0.1:4282/docs/ui-sdk',
        reuseExistingServer: false,
        timeout: 180_000,
        gracefulShutdown: { signal: 'SIGTERM', timeout: 1_000 },
        stdout: 'ignore',
        stderr: 'pipe',
    },
});
