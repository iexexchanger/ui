import { defineConfig } from '@playwright/test';

/**
 * Runs the acceptance matrix on a dedicated development server so Angular diagnostics stay
 * enabled. Freeze the served revision so edits during a run cannot invalidate lazy chunks.
 * Keep measurements and screenshots separate from the production showcase suite.
 */
export default defineConfig({
    testDir: '.',
    testMatch: '**/*.e2e.ts',
    outputDir: '../../dist/quality/results',
    snapshotPathTemplate: '{testDir}/../../dist/quality/baselines/{platform}/{arg}{ext}',
    updateSnapshots: 'none',
    workers: 1,
    forbidOnly: Boolean(process.env['CI']),
    reporter: [['list'], ['html', { outputFolder: '../../dist/quality/report', open: 'never' }]],
    use: {
        baseURL: 'http://127.0.0.1:4289',
        browserName: 'chromium',
        locale: 'en-US',
        timezoneId: 'UTC',
        reducedMotion: 'reduce',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    webServer: {
        cwd: '../..',
        command:
            'pnpm exec ng serve app --host 127.0.0.1 --port 4289 --live-reload=false --hmr=false --watch=false',
        url: 'http://127.0.0.1:4289/components/input',
        timeout: 180_000,
        reuseExistingServer: false,
    },
});
