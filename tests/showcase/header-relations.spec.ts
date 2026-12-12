import { test, expect } from '@playwright/test';

/**
 * Opening search from the mobile menu removes the focused link from the DOM. Escape must return
 * focus to the persistent navigation button.
 */
test('Ctrl+K from the mobile menu preserves the focus target for Escape', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/components');
    const trigger = page.getByRole('button', { name: 'Open menu' });
    await trigger.click();
    const menu = page.locator('#demo-menu-content');
    const link = menu.getByRole('link', { name: 'Installation' });
    await link.focus();
    await expect(link).toBeFocused();
    await link.press('Control+k');
    const input = page.getByRole('combobox', { name: 'Search documentation' });
    await expect(input).toBeFocused();
    await expect(menu).toBeHidden();
    await input.press('Escape');
    await expect(trigger).toBeFocused();
});

for (const [width, label, id] of [
    [1280, 'Search documentation', 'demo-search-content'],
    [390, 'Find a component', 'demo-search-content'],
    [390, 'Open menu', 'demo-menu-content'],
] as const) {
    /**
     * The trigger stays in the header while the panel mounts on demand. Its aria-controls must
     * point to an existing dialog.
     */
    test(`the header associates the ${label} button with its open panel`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await page.goto('/components');
        const button = page.locator('header.site-header button[aria-label="' + label + '"]');
        await expect(button).toBeVisible();
        expect(await button.getAttribute('aria-controls')).toBeNull();
        await button.click();
        await expect(button).toHaveAttribute('aria-controls', id);
        await expect(page.locator('#' + id)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(button).toBeFocused();
        await expect(button).not.toHaveAttribute('aria-controls');
    });
}
