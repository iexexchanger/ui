import { expect, test } from '@playwright/test';

/**
 * An external label can open the native file picker before Angular loads. Start application
 * modules after that selection, then check delivery, field clearing, and a second selection of the
 * same file.
 */
test('a native file selection before hydration is delivered once and can be repeated', async ({ page }) => {
    let release = (): void => undefined;
    const scripts = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(/\.m?js(?:\?.*)?$/, async (route) => {
        await scripts;
        await route.continue();
    });
    try {
        await page.goto('/interaction-adapters', { waitUntil: 'commit' });
        const fixture = page.locator('#interaction-adapters');
        const field = page.locator('#fixture-files');
        const received = page.getByRole('list', { name: 'Полученные файлы' }).getByRole('listitem');
        const file = { name: 'before-hydration.txt', mimeType: 'text/plain', buffer: Buffer.from('FAQ') };
        await expect(fixture).toHaveAttribute('data-hydrated', 'pending');
        const chooser = page.waitForEvent('filechooser');
        await page.locator('label[for="fixture-files"]').click();
        await (await chooser).setFiles(file);
        await expect(field).toHaveValue(/before-hydration\.txt$/);
        await expect(received).toHaveCount(0);

        release();
        await expect(fixture).toHaveAttribute('data-hydrated', 'ready');
        await expect(received).toHaveText([file.name]);
        await expect(field).toHaveValue('');
        await field.dispatchEvent('change');
        await field.setInputFiles(file);
        await expect(received).toHaveText([file.name, file.name]);
    } finally {
        release();
    }
});
