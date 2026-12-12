import { expect, test } from '@playwright/test';

/**
 * Checks that safely rendered text retains its identity with an empty initial query. After
 * hydration Command uses fuzzy matching and Angular renders the mark elements.
 */
test('SDK text preserves server DOM and escaping during hydration', async ({ page, request }) => {
    const response = await request.get('/sdk-text');
    expect(response.ok()).toBe(true);
    const html = await response.text();
    expect(html).toContain('data-hydrated="pending"');
    expect(html).toContain('Résumé');
    expect(html).toContain('&lt;img');
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    let release: (() => void) | undefined;
    const scriptsAllowed = new Promise<void>((resolve) => { release = resolve; });
    await page.route(/\.(?:m?js)(?:\?.*)?$/, async (route) => {
        await scriptsAllowed;
        await route.continue();
    });
    try {
        await page.goto('/sdk-text', { waitUntil: 'commit' });
        const fixture = page.locator('#sdk-text-fixture');
        await expect(fixture).toHaveAttribute('data-hydrated', 'pending');
        const label = page.locator('#sdk-text-static-label');
        const original = await label.elementHandle();
        if (!original) throw new Error('Server-rendered fixture text node not found.');
        const serverContent = await label.textContent();
        await expect(label.locator('mark')).toHaveCount(0);
        release?.();
        await expect(fixture).toHaveAttribute('data-hydrated', 'ready');
        expect(await original.evaluate((element) => element === document.querySelector('#sdk-text-static-label'))).toBe(true);
        expect(await label.textContent()).toBe(serverContent);
        await expect(label.locator('mark')).toHaveCount(0);
        await expect(page.locator('#sdk-text-fixture img')).toHaveCount(0);
        const input = page.getByRole('combobox', { name: 'Нечёткий поиск команд', exact: true });
        await input.fill('resume');
        await expect(label.locator('mark')).toHaveText('Résumé');
        expect(await label.textContent()).toBe(serverContent);
        await expect(page.locator('#sdk-command').getByRole('option', { name: 'Résumé', exact: true })).toBeVisible();
        await input.fill('gp');
        await expect(page.locator('#sdk-command').getByRole('option', { name: 'Git push', exact: true })).toBeVisible();
        expect(errors).toEqual([]);
    } finally {
        release?.();
    }
});
