import { expect, test } from '@playwright/test';

/**
 * Router microtasks can finish before a native click bubbles to nav. Check navigation through a
 * nested label and keyboard reselection. The server renders a persistent sidebar. After hydration
 * the browser activates Sheet.
 */
test('Sidebar closes the mobile panel on RouterLink navigation after hydration', async ({
    page,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto('/sidebar-navigation');
    expect(await response?.text()).toContain('data-mode="desktop"');
    const sidebar = page.locator('ui-sidebar');
    await expect(sidebar).toHaveAttribute('data-mode', 'mobile');
    const trigger = sidebar.getByRole('button', { name: 'Открыть разделы' });
    const sheet = page.getByRole('dialog', { name: 'Разделы' });
    await trigger.click();
    await sheet.getByText('Список', { exact: true }).click();
    await expect(page).toHaveURL(/\/sidebar-navigation\?view=list$/);
    await expect(sheet).toHaveCount(0);
    await expect(trigger).toBeFocused();

    await trigger.press('Enter');
    await sheet.getByRole('link', { name: 'Архив' }).press('Enter');
    await expect(page).toHaveURL(/\/sidebar-navigation\?view=archive$/);
    await expect(sheet).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(errors).toEqual([]);
});
