import { expect, test } from '@playwright/test';

test('streaming Code Block reuses the server-rendered text node and completed lines', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    let allowScripts: (() => void) | undefined;
    const scriptsAllowed = new Promise<void>((resolve) => {
        allowScripts = resolve;
    });
    await page.route(/\.(?:m?js)(?:\?.*)?$/, async (route) => {
        await scriptsAllowed;
        await route.continue();
    });
    try {
        await page.goto('/code-block-streaming', { waitUntil: 'commit' });
        const fixture = page.locator('#code-block-streaming-fixture');
        await expect(fixture).toHaveAttribute('data-hydrated', 'pending');
        const plain = page.getByTestId('code-stream-plain').locator('code');
        const incremental = page.getByTestId('code-stream-incremental').locator('code');
        const source = Array.from({ length: 5000 }, (_, index) => `line ${index}`).join('\n');
        await expect(plain).toHaveText(source);
        await expect(plain.locator('*')).toHaveCount(0);
        await expect(incremental.locator('[data-line="1"]')).toHaveCount(1);
        await page.evaluate(() => {
            Reflect.set(window, '__iexStreamingServerNodes', {
                code: document.querySelector('[data-testid="code-stream-plain"] code'),
                text: document.querySelector('[data-testid="code-stream-plain"] code')?.firstChild,
                line: document.querySelector(
                    '[data-testid="code-stream-incremental"] [data-line="1"]',
                ),
            });
        });
        allowScripts?.();
        await expect(fixture).toHaveAttribute('data-hydrated', 'ready');
        expect(
            await page.evaluate(() => {
                const saved: unknown = Reflect.get(window, '__iexStreamingServerNodes');
                if (
                    typeof saved !== 'object' ||
                    saved === null ||
                    !('code' in saved) ||
                    !('text' in saved) ||
                    !('line' in saved)
                )
                    return false;
                const code = document.querySelector('[data-testid="code-stream-plain"] code');
                const line = document.querySelector(
                    '[data-testid="code-stream-incremental"] [data-line="1"]',
                );
                return (
                    saved.code === code && saved.text === code?.firstChild && saved.line === line
                );
            }),
        ).toBe(true);
        await page.locator('#code-stream-append').click();
        await expect(plain).toHaveText(`${source}\nnext 0`);
        await expect(incremental).toHaveText(`${source}\nnext 0`);
        expect(errors).toEqual([]);
    } finally {
        allowScripts?.();
    }
});
