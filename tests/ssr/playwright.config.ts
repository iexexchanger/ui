import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { isolatedFirefoxLaunchOptions } from '../browser/firefox-launch';

const root = new URL('../../', import.meta.url);

/** The SSR verifier supplies its temporary server URL, so ng serve is unnecessary. */
export default defineConfig({
    testDir: fileURLToPath(new URL('./', import.meta.url)),
    testMatch: '**/*.spec.ts',
    fullyParallel: false,
    workers: 1,
    forbidOnly: Boolean(process.env['CI']),
    retries: 0,
    timeout: 45_000,
    expect: { timeout: 10_000 },
    outputDir: fileURLToPath(new URL('dist/test-results/ssr/', root)),
    reporter: [
        ['list'],
        [
            'json',
            {
                outputFile: fileURLToPath(
                    new URL('dist/verification/ssr-browser-results.json', root),
                ),
            },
        ],
        [
            'html',
            {
                outputFolder: fileURLToPath(new URL('dist/ssr-playwright-report/', root)),
                open: 'never',
            },
        ],
    ],
    use: {
        baseURL: process.env['SSR_VERIFICATION_URL'] ?? 'http://127.0.0.1:4281',
        reducedMotion: 'reduce',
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
});
