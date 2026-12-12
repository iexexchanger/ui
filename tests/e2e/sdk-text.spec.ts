import { expect, test, type Locator, type Page } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Opens the chosen dynamic Combobox layout from the keyboard.
 *
 * @param page An open fixture with an empty initial query.
 * @param mode Search field placement or a trigger-only layout.
 * @returns The native element that should hold focus after option removal.
 */
async function openDynamicList(page: Page, mode: 'inline' | 'popup' | 'trigger'): Promise<Locator> {
    if (mode === 'inline') {
        const input = page.getByRole('combobox', { name: 'Динамический список', exact: true });
        await input.press('ArrowDown');
        await expect(page.getByRole('option', { name: 'Второй пункт', exact: true })).toBeVisible();
        return input;
    }
    await page.getByRole('button', { name: mode === 'popup' ? 'Поле в панели' : 'Только триггер', exact: true }).click();
    const trigger = page.locator('[data-sdk-dynamic-combo] ui-combobox-trigger button');
    await trigger.press('ArrowDown');
    await expect(page.getByRole('option', { name: 'Второй пункт', exact: true })).toBeVisible();
    return mode === 'popup'
        ? page.getByRole('combobox', { name: 'Поиск динамического списка', exact: true })
        : trigger;
}

/**
 * Waits for the next frame after the observed DOM update so render callbacks can run without a
 * fixed delay.
 *
 * @param page A page with the updated list state.
 */
async function waitForBrowserRender(page: Page): Promise<void> {
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
}

test.beforeEach(async ({ page }) => {
    await page.goto('/sdk-text');
    await assertFixtureBuild(page);
    await expect(page.locator('#sdk-text-fixture')).toHaveAttribute('data-hydrated', 'ready');
});

test('Command matches nonconsecutive characters and keywords while preserving the source text', async ({ page }) => {
    const input = page.getByRole('combobox', { name: 'Нечёткий поиск команд', exact: true });
    await input.fill('gp');
    const item = page.locator('#sdk-command').getByRole('option', { name: 'Git push', exact: true });
    await expect(item).toBeVisible();
    await expect(item.locator('mark')).toHaveText(['G', 'p']);
    expect(await item.locator('[data-sdk-label]').textContent()).toBe('Git push');
    await expect(page.locator('#sdk-command').getByRole('option')).toHaveCount(1);
    await input.fill('cfg');
    await expect(page.locator('#sdk-command').getByRole('option', { name: 'Настройки', exact: true })).toBeVisible();
    await expect(page.locator('#sdk-command').getByRole('option', { name: 'Настройки', exact: true }).locator('mark')).toHaveCount(0);
    await input.clear();
    await expect(page.locator('#sdk-command').getByRole('option')).toHaveCount(4);
});

test('Combobox supports fuzzy and accent-insensitive matching and keeps labels as plain text', async ({ page }) => {
    const input = page.getByRole('combobox', { name: 'Нечёткий поиск вариантов', exact: true });
    const panel = page.locator('[data-ui-combobox-overlay="true"]');
    await input.fill('resume');
    await expect(panel.getByRole('option', { name: 'Résumé', exact: true })).toBeVisible();
    await expect(panel.getByRole('option', { name: 'Résumé', exact: true }).locator('mark')).toHaveText('Résumé');
    expect(await panel.getByRole('option', { name: 'Résumé', exact: true }).locator('[data-sdk-label]').textContent()).toBe('Résumé');
    await input.fill('gp');
    await expect(panel.getByRole('option', { name: 'Git push', exact: true })).toBeVisible();
    await input.fill('img');
    const markup = panel.getByRole('option', { name: '<img src=x onerror="alert(1)">', exact: true });
    await expect(markup).toBeVisible();
    await expect(markup.locator('mark')).toHaveText('img');
    expect(await markup.locator('[data-sdk-label]').textContent()).toBe('<img src=x onerror="alert(1)">');
    await expect(page.locator('#sdk-text-fixture img, [data-ui-combobox-overlay] img')).toHaveCount(0);
});

for (const mode of ['inline', 'popup', 'trigger'] as const) {
    test(`removing an option from the DOM restores focus in ${mode}`, async ({ page }) => {
        const destination = await openDynamicList(page, mode);
        const option = page.getByRole('option', { name: 'Второй пункт', exact: true });
        await option.focus();
        await expect(option).toBeFocused();
        const removedId = await option.getAttribute('id');
        await option.press('Delete');
        await expect(option).toHaveCount(0);
        await expect(destination).toBeFocused();
        await expect(page.locator('[data-sdk-dynamic-combo]')).toHaveAttribute('data-state', 'open');
        if (mode !== 'trigger') {
            await expect(destination).not.toHaveAttribute('aria-activedescendant', removedId ?? '');
        }
    });
}

for (const property of ['display', 'visibility'] as const) {
    test(`a panel field hidden by ${property} yields focus to the visible trigger`, async ({ page }) => {
        const input = await openDynamicList(page, 'popup');
        const option = page.getByRole('option', { name: 'Второй пункт', exact: true });
        await option.focus();
        await expect(option).toBeFocused();
        await input.evaluate((element, styleProperty) => {
            if (!(element instanceof HTMLInputElement)) {
                throw new Error('Expected a native search field in the panel.');
            }
            element.style.setProperty(styleProperty, styleProperty === 'display' ? 'none' : 'hidden');
        }, property);
        await option.press('Delete');
        await expect(option).toHaveCount(0);
        await expect(page.locator('[data-sdk-dynamic-combo] ui-combobox-trigger button')).toBeFocused();
        await expect(page.locator('[data-sdk-dynamic-combo]')).toHaveAttribute('data-state', 'open');
    });
}

test('focus recovery after removal respects an external focus target', async ({ page }) => {
    await openDynamicList(page, 'inline');
    const option = page.getByRole('option', { name: 'Второй пункт', exact: true });
    await option.focus();
    await option.press('Shift+Delete');
    await expect(option).toHaveCount(0);
    await waitForBrowserRender(page);
    await expect(page.locator('#sdk-text-outside')).toBeFocused();
});

test('closing the panel during removal cancels focus recovery', async ({ page }) => {
    const input = await openDynamicList(page, 'inline');
    const option = page.getByRole('option', { name: 'Второй пункт', exact: true });
    await option.focus();
    await option.press('Alt+Delete');
    await expect(page.locator('[data-sdk-dynamic-combo]')).toHaveAttribute('data-state', 'closed');
    await waitForBrowserRender(page);
    await expect(input).not.toBeFocused();
});
