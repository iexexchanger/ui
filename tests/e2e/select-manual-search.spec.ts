import {expect, test} from '@playwright/test';

test('compact search opens without autofocus and supports keyboard selection', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto('/regressions');
    const trigger = page.getByRole('combobox', {name: 'Способ связи без автофокуса', exact: true});
    await trigger.click();
    const selected = page.getByRole('option', {name: 'Email', exact: true});
    await expect(selected).toBeFocused();
    const search = page.locator('[data-ui-select-search-input]');
    await expect(search).not.toBeFocused();
    expect(await search.evaluate((element) => element.getBoundingClientRect().height)).toBeLessThanOrEqual(34);

    await selected.press('Shift+Tab');
    await expect(search).toBeFocused();
    await search.press('Tab');
    await expect(selected).toBeFocused();

    await selected.press('ArrowDown');
    await expect(page.getByRole('option', {name: 'Telegram', exact: true})).toBeFocused();
    await search.click();
    await expect(search).toBeFocused();
    await search.fill('Tele');
    await search.press('Enter');
    await expect(trigger).toContainText('Telegram');
    await expect(trigger).toBeFocused();
    await trigger.press('ArrowDown');
    await expect(page.getByRole('option', {name: 'Telegram', exact: true})).toBeFocused();
    await expect(search).not.toBeFocused();
});
