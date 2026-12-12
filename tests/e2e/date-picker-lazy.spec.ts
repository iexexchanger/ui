import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * The first activation loads and builds the grid. The second reuses the loaded code. Check focus
 * and the selected date in both cases.
 */
test('Date Picker preserves focus and value when opened from the keyboard', async ({ page }) => {
    await page.goto('/forms-fixes');
    await assertFixtureBuild(page);
    const trigger = page.locator('[data-clearable-date] button[aria-haspopup="dialog"]');
    const panel = page.getByRole('dialog', { name: 'Выбор даты' });
    const day = panel.locator('[role="gridcell"][tabindex="0"]');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    for (const key of ['Enter', 'Space']) {
        await trigger.press(key);
        await expect(day).toHaveAttribute('data-date', '2026-09-09');
        await expect(day).toBeFocused();
        await expect(panel.locator('.ui-calendar-next svg')).toHaveAttribute('aria-hidden', 'true');
        await page.keyboard.press('Escape');
        await expect(trigger).toBeFocused();
        await expect(panel).toHaveCount(0);
        await expect(page.locator('[data-cleared-date]')).toHaveText('selected');
    }
});

/**
 * If the form becomes disabled, a late grid load must neither reopen the popup nor return focus to
 * the disabled field.
 */
test('Date Picker leaves focus on a field selected while the picker opens', async ({ page }) => {
    await page.goto('/forms-fixes');
    await assertFixtureBuild(page);
    const trigger = page.locator('[data-fieldset-fields] ui-date-picker button[aria-haspopup="dialog"]');
    const outside = page.getByRole('button', { name: 'Переключить блокировку' });
    await trigger.click();
    await outside.click();
    await outside.focus();
    await expect(trigger).toBeDisabled();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('[data-slot="popover-content"]')).toHaveCount(0);
    await expect(outside).toBeFocused();
});
