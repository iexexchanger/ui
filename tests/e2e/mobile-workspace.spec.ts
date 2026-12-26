import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

test('a long picker changes height without remounting its editor', async ({ page }) => {
    await page.goto('/adaptive-virtual');
    await expect(page.locator('#select-virtual-fixture')).toHaveAttribute('data-hydrated', 'ready');
    const trigger = page.getByRole('combobox', { name: 'Виртуальный выбор', exact: true });
    await trigger.click();
    const panel = page.getByRole('dialog');
    await expect(panel).toBeVisible();
    const grow = panel.getByRole('button', { name: 'Expand', exact: true });
    await expect(grow).toBeVisible({ timeout: 3000 });
    const initial = await panel.evaluate((node) => node.getBoundingClientRect().top);
    await grow.click();
    await expect
        .poll(() => panel.evaluate((node) => node.getBoundingClientRect().top))
        .toBeLessThan(initial - 80);
    await panel.getByRole('button', { name: 'Collapse', exact: true }).click();
    await expect
        .poll(() => panel.evaluate((node) => node.getBoundingClientRect().top))
        .toBeGreaterThan(initial);
    await expect(page.getByRole('listbox')).toHaveCount(1);
});

for (const name of [
    'Record summary',
    'Edit address',
    'Workspace navigation',
    'More actions',
    'Image gallery',
    'Host theme',
]) {
    test('mobile workspace exposes ' + name, async ({ page }) => {
        await page.goto('/mobile-workspace');
        await expect(page.getByRole('heading', { name: 'Mobile workspace' })).toBeVisible();
        await expect(
            page.getByText(name, { exact: true }).filter({ visible: true }).first(),
        ).toBeVisible({ timeout: 1500 });
    });
}

test('generated record details, sorting and the table share selection', async ({ page }) => {
    await page.goto('/mobile-workspace');
    const records = page.locator('[data-slot="data-table-summary"]');
    await records.getByRole('checkbox').first().check();
    await records.locator('summary').first().click();
    await expect(records.getByText('north', { exact: true })).toBeVisible();
    await page.getByText('Sort and filter').click();
    await page.getByRole('button', { name: 'Area' }).click();
    await page.getByRole('button', { name: 'Area' }).click();
    await expect(records.getByRole('checkbox').last()).toBeChecked();
    await page.getByRole('button', { name: 'Record summary' }).click();
    await expect(page.locator('tbody input').last()).toBeChecked();
});

test('the form retains typed fields across validation, steps and rotation', async ({ page }) => {
    await page.goto('/mobile-workspace');
    const street = page.getByLabel('Street');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(street).toBeFocused();
    await street.fill('Oak');
    await page.getByRole('button', { name: 'Next field' }).click();
    await expect(page.getByLabel('City')).toBeFocused();
    await page.getByLabel('City').fill('Oslo');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.setViewportSize({ width: 900, height: 500 });
    await page.getByLabel('Postal code').fill('1234');
    await page.getByRole('button', { name: 'Save address' }).click();
    await expect(page.locator('#saved-address')).toHaveText('Oak Oslo 1234');
});

test('the same destination and editor survive the rail and sidebar transitions', async ({
    page,
}) => {
    await page.goto('/mobile-workspace');
    const shell = page.locator('ui-app-shell');
    await expect(shell).toHaveAttribute('data-navigation', 'bottom');
    await shell.getByRole('button', { name: 'Activity' }).click();
    const open = shell.getByRole('button', { name: 'Open record' });
    await open.focus();
    await open.press('Enter');
    const editor = shell.getByLabel('Record note');
    await editor.fill('draft');
    await page.setViewportSize({ width: 850, height: 680 });
    await expect(shell).toHaveAttribute('data-navigation', 'rail');
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(shell).toHaveAttribute('data-navigation', 'side');
    await expect(open).toBeVisible();
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(editor).toHaveValue('draft');
    await shell.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(open).toBeFocused();
    await expect(shell.locator('#active')).toHaveText('activity');
    await shell.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Export records' }).click();
    await expect(shell.locator('#active')).toHaveText('export');
});

test('a compact tab picker and append mode retain their selection when wide', async ({ page }) => {
    await page.goto('/mobile-workspace');
    const picker = page.getByRole('combobox', { name: 'Sections' });
    await expect(picker).toBeVisible({ timeout: 2500 });
    await picker.selectOption({ label: 'Security' });
    await expect(page.getByText('Security options')).toBeVisible();
    await page.getByRole('button', { name: 'Show more' }).click();
    await expect(page.locator('#current-page')).toHaveText('2');
    await page.setViewportSize({ width: 1200, height: 800 });
    await expect(page.getByRole('tab', { name: 'Security' })).toHaveAttribute(
        'aria-selected',
        'true',
    );
    await expect(page.locator('#current-page')).toHaveText('2');
});

test('image zoom, gallery traversal and Escape return to a single trigger', async ({ page }) => {
    await page.goto('/mobile-workspace');
    const trigger = page.getByRole('button', { name: 'Image gallery' });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Image gallery' });
    await dialog.getByRole('button', { name: 'Zoom in' }).click();
    await expect(dialog.locator('img')).toHaveJSProperty('alt', 'Teal marker');
    await expect(dialog.locator('img')).toHaveAttribute('style', /200%/);
    await dialog.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(dialog.locator('img')).toHaveJSProperty('alt', 'Blue marker');
    await expect(dialog.locator('img')).toHaveAttribute('style', /100%/);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
});

test('the wheel, local history and explicit actions work without a gesture', async ({
    page,
    context,
}) => {
    await page.goto('/mobile-workspace');
    const wheel = page.getByRole('listbox', { name: 'Delivery time' });
    await wheel.press('End');
    await expect(page.locator('#time')).toHaveText('15:00');
    const search = page.getByRole('searchbox', { name: 'Find records' });
    await search.fill('North');
    await search.press('Enter');
    const result = page.locator('#last');
    await expect(result).toHaveText('North');
    await expect(page.locator('ui-search-bar datalist option')).toHaveCount(1);
    await page.getByRole('button', { name: 'Clear history' }).click();
    await expect(page.locator('ui-search-bar datalist option')).toHaveCount(0);
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await expect(result).toHaveText('refreshed');
    await page.getByRole('button', { name: 'Row actions' }).click();
    await page.locator('ui-swipe-actions').getByRole('button', { name: 'Copy link' }).click();
    await expect(result).toHaveText('copy');
    const intro = page.locator('ui-onboarding');
    await intro.getByRole('button', { name: 'Next' }).click();
    await intro.getByRole('button', { name: 'Done' }).click();
    await expect(result).toHaveText('completed');
    await context.setOffline(true);
    await expect(page.locator('ui-connectivity-banner')).toContainText('Offline');
    await context.setOffline(false);
    await expect(page.locator('ui-connectivity-banner')).toContainText('Connected');
});

test('filter cancellation and action confirmation stay separate', async ({ page }) => {
    await page.goto('/mobile-workspace');
    const result = page.locator('#last');
    const filters = page.getByRole('button', { name: 'Filters', exact: true });
    await filters.click();
    const panel = page.getByRole('dialog');
    await expect(panel).toContainText('Filter settings');
    await page.keyboard.press('Escape');
    await expect(result).toHaveText('canceled');
    await expect(panel).toBeHidden();
    await filters.click();
    await panel.getByRole('button', { name: 'Apply' }).click();
    await expect(result).toHaveText('applied');
    await expect(panel).toBeHidden();
    await page.getByRole('button', { name: 'Choose action' }).click();
    await panel.getByRole('button', { name: 'Save' }).click();
    await expect(result).toHaveText('save');
});

test('WebView insets propagate and back consumes one open filter sheet only', async ({ page }) => {
    await page.goto('/mobile-workspace');
    await expect(page.locator('#host-theme')).toHaveText('dark');
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('--ui-drawer-safe-bottom', '24px');
    expect(
        await page.evaluate(() =>
            document.dispatchEvent(new Event('ui-host-back', { cancelable: true })),
        ),
    ).toBe(false);
    await expect(dialog).toBeHidden();
    await expect(page.locator('#last')).toHaveText('canceled');
    expect(
        await page.evaluate(() =>
            document.dispatchEvent(new Event('ui-host-back', { cancelable: true })),
        ),
    ).toBe(true);
});

test('Enter advances a valid intermediate step without publishing a partial address', async ({
    page,
}) => {
    await page.goto('/mobile-workspace');
    await expect(page.locator('#host-theme')).toHaveText('dark');
    await page.getByLabel('Street').fill('Pine');
    const city = page.getByLabel('City');
    await city.fill('Oslo');
    await city.press('Enter');
    const postal = page.getByLabel('Postal code');
    await expect(postal).toBeVisible();
    await expect(page.locator('#saved-address')).toHaveText('');
    await postal.fill('1234');
    await postal.press('Enter');
    await expect(page.locator('#saved-address')).toHaveText('Pine Oslo 1234');
});

test('an intermediate requestSubmit is not an application submission', async ({ page }) => {
    await page.goto('/mobile-workspace');
    await expect(page.locator('#host-theme')).toHaveText('dark');
    await page.getByLabel('Street').fill('Park');
    await page.getByLabel('City').fill('Oslo');
    await page
        .locator('form[uiAdaptiveForm]')
        .evaluate((form: HTMLFormElement) => form.requestSubmit());
    await expect(page.getByLabel('Postal code')).toBeVisible();
    await expect(page.locator('#saved-address')).toHaveText('');
});

test('resizing a focused tab list moves focus between the two representations', async ({
    page,
}) => {
    await page.goto('/mobile-workspace');
    const compact = page.getByRole('combobox', { name: 'Sections' });
    await compact.selectOption({ label: 'Alerts' });
    await compact.focus();
    await page.setViewportSize({ width: 1080, height: 800 });
    await expect(page.getByRole('tab', { name: 'Alerts' })).toBeFocused({ timeout: 2500 });
    await page.setViewportSize({ width: 320, height: 740 });
    await expect(compact).toBeFocused();
    await expect(compact.locator('option:checked')).toHaveText('Alerts');
    const field = page.getByLabel('Street');
    await field.focus();
    await page.setViewportSize({ width: 1080, height: 800 });
    await expect(compact).toHaveCount(0);
    await expect(field).toBeFocused();
});

test('the wheel commits a deliberate scroll and stays quiet during hydration', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/mobile-workspace');
    await expect(page.locator('#host-theme')).toHaveText('dark');
    const wheel = page.getByRole('listbox', { name: 'Delivery time' });
    const time = page.locator('#time');
    await expect(time).toHaveText('09:00');
    await wheel.hover();
    await page.mouse.wheel(0, 160);
    await expect(time).toHaveText('15:00');
    await wheel.press('PageUp');
    await expect(time).toHaveText('09:00');
    await expect(wheel.getByRole('option', { selected: true })).toHaveText('09:00');
    expect(errors).toEqual([]);
});
