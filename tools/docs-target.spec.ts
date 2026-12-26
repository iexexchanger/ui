import { afterEach, describe, expect, it, vi } from 'vitest';

describe('Documentation acceptance target', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.resetModules();
    });

    it.each([
        ['docs:verify', 'http://127.0.0.1:4319', true],
        ['docs:test', 'https://docs.example.test', false],
    ] as const)(
        'uses the intended server for %s with an inherited origin',
        async (script, url, local) => {
            vi.stubEnv('IEX_UI_FIREFOX_APP_DATA_ISOLATION', '0');
            vi.stubEnv('npm_lifecycle_event', script);
            vi.stubEnv('DOCS_ORIGIN', 'https://docs.example.test');
            const { default: config } = await import('../tests/docs/playwright.config');
            expect(config.use?.baseURL).toBe(url);
            expect(Boolean(config.webServer)).toBe(local);
        },
    );
});
