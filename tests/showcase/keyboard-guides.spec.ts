import { expect, test } from '@playwright/test';

/**
 * The guide explains key behavior in both orientations and covers native shortcuts absent from the
 * JavaScript handlers.
 */
test('Radio Group explains selection, group entry, and RTL arrow keys', async ({ page }) => {
    await page.goto('/components/radio-group#keyboard');
    const guide = page.locator('#keyboard');
    for (const key of [
        'Tab',
        'Space',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Home',
        'End',
    ]) {
        await expect(guide.locator('kbd').getByText(key, { exact: true })).toBeVisible();
    }
    await expect(guide).toContainText('RTL');
    await expect(guide).toContainText('disabled');
});

/**
 * One editor supports both text selection and numeric changes. The PageUp and PageDown
 * instructions must state the step size.
 */
test('Number Field distinguishes text selection, stepping, and jumping to a limit', async ({ page }) => {
    await page.goto('/components/number-field#keyboard');
    const guide = page.locator('#keyboard');
    await expect(guide).toContainText('10 steps');
    await expect(guide).toContainText('Shift');
    await expect(guide).toContainText('select text');
});
