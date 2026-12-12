import { expect, test } from '@playwright/test';

/**
 * Checks the home link and font-independent logo. The browser must load the same mark for the tab
 * without contacting another domain.
 */
test('the header and browser tab use the iEX UI vector logo', async ({ page }) => {
    await page.goto('/components/alert');
    const home = page.getByRole('link', { name: 'iEX UI — Home' });
    await expect(home).toBeVisible();
    const icon = page.locator('head link[rel="icon"][type="image/svg+xml"]');
    // Check the final browser URL. Relative links must work at the site root and under a custom
    // base href.
    const iconUrl = new URL('/brand/icon.svg', page.url()).href;
    await expect(icon).toHaveJSProperty('href', iconUrl);
    const response = await page.request.get(iconUrl);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('image/svg+xml');
    expect(await response.text()).toContain('prefers-color-scheme');
    for (const width of [320, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 768 });
        await expect(home.locator('svg')).toBeInViewport({ ratio: 1 });
        const mark = await home.locator('svg').boundingBox();
        expect(mark?.width).toBeGreaterThanOrEqual(width < 640 ? 72 : 90);
        if (!mark) throw new Error('The header logo did not render.');
        for (const coordinate of [mark.x, mark.y, mark.width, mark.height]) {
            expect(coordinate).toBeCloseTo(Math.round(coordinate), 2);
        }
        await expect(page.locator('html')).toHaveJSProperty('scrollWidth', width);
    }
});

/**
 * Both editors open from the header. The catalog stays available in the docs and gives the editors
 * room to fill the page.
 */
test('the header opens Create and Typeset with full-width workspaces', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto('/components');
    const tools = page.getByRole('navigation', { name: 'Design tools' });
    await expect(tools).toBeVisible();
    for (const name of ['Create', 'Typeset']) {
        const link = tools.getByRole('link', { name, exact: true });
        await link.click();
        await expect(page).toHaveTitle(name + ' — iEX UI');
        await expect(link).toHaveAttribute('aria-current', 'page');
        await expect(page.locator('.site-sidebar')).toHaveCount(0);
        await expect(page.locator('.site-footer')).toHaveCount(0);
        await expect(page.getByRole('main')).toHaveJSProperty('clientWidth', 1280);
    }
    await page.getByRole('banner').getByRole('link', { name: 'Components' }).click();
    await expect(page.locator('.site-sidebar')).toBeInViewport();
});

/**
 * Keyboard users must be able to reach the editors on narrow screens. Searching by name opens the
 * same destination without duplicate entries.
 */
test('mobile navigation and search lead to the design tools', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('dialog', { name: 'iEX UI navigation' });
    await expect(menu.getByRole('link', { name: 'Create', exact: true })).toBeVisible();
    await menu.getByRole('link', { name: 'Typeset', exact: true }).press('Enter');
    await expect(page).toHaveTitle('Typeset — iEX UI');
    await expect(menu).toBeHidden();
    await page.getByRole('button', { name: 'Find a component' }).click();
    const search = page.getByRole('dialog', { name: 'Search documentation' });
    await search.getByRole('combobox').fill('Create');
    await search
        .getByRole('option', { name: /Create/ })
        .first()
        .click();
    await expect(page).toHaveTitle('Create — iEX UI');
});
