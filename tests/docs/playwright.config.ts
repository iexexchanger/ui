import { defineConfig } from '@playwright/test';
import { isolatedFirefoxLaunchOptions } from '../browser/firefox-launch';

// Local release checks must exercise the build produced in this checkout, even if a
// previous live acceptance run left DOCS_ORIGIN in the shell environment.
const origin =
    process.env['npm_lifecycle_event'] === 'docs:verify'
        ? undefined
        : process.env['DOCS_ORIGIN']?.trim() || undefined;

export default defineConfig({
    testDir: '.',
    outputDir: '../../dist/docs-tests',
    workers: 3,
    projects: [
        { name: 'chromium', use: { browserName: 'chromium' } },
        {
            name: 'firefox',
            use: { browserName: 'firefox', launchOptions: isolatedFirefoxLaunchOptions() },
        },
        { name: 'webkit', use: { browserName: 'webkit' } },
    ],
    timeout: origin ? 180_000 : 30_000,
    expect: { timeout: origin ? 15_000 : 5_000 },
    use: { baseURL: origin ?? 'http://127.0.0.1:4319', trace: 'retain-on-failure' },
    ...(origin
        ? {}
        : {
              webServer: {
                  command: 'node apps/docs/serve.mjs',
                  cwd: '../..',
                  url: 'http://127.0.0.1:4319/',
                  reuseExistingServer: false,
              },
          }),
});
