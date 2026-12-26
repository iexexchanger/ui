import { expect, test } from '@playwright/test';

/**
 * A native host starts only on the client. The server preserves an editable form and a
 * conventional table until the browser has measured the local column.
 */
test('hydration preserves early typing while installing the mobile host', async ({
    page,
    request,
}) => {
    const response = await request.get('/mobile-workspace');
    const html = await response.text();
    expect(html).toContain('Edit address');
    expect(html).toContain('Workspace navigation');
    expect(html).not.toContain('data-connectivity="true"');
    const issues: string[] = [];
    page.on('pageerror', (error) => issues.push(error.message));
    page.on('console', (event) => {
        if (/NG05\d+/.test(event.text())) issues.push(event.text());
    });
    await page.setViewportSize({ width: 390, height: 844 });
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(/\.m?js(?:\?.*)?$/, async (route) => {
        await gate;
        await route.continue();
    });
    const input = page.getByLabel('Street');
    try {
        await page.goto('/mobile-workspace', { waitUntil: 'commit' });
        await expect(page.getByRole('table')).toHaveCount(1);
        await input.fill('Park Avenue');
    } finally {
        release();
    }
    await expect(page.locator('#host-theme')).toHaveText('dark');
    await expect(page.locator('[data-slot="data-table-summary"]')).toBeVisible();
    await expect(input).toHaveValue('Park Avenue');

    const filters = page.getByRole('button', { name: 'Filters', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Filters', exact: true });
    const field = dialog.getByLabel('Filter settings');
    await filters.click();
    await field.fill('North');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await filters.click();
    await expect(field).toHaveValue('North');
    await dialog.getByRole('button', { name: 'Apply' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('#last')).toHaveText('applied');
    expect(issues).toEqual([]);
});
