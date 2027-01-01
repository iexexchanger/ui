import { expect, test } from '@playwright/test';

/**
 * The adaptive unit picker preserves an unfinished decimal and resets through the parent form.
 */
test('keeps decimal drafts separate from native submission and resets the unit', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/components/decimal-field#examples');
    const card = page.locator('iex-decimal-field-detailed-examples');
    const field = card.getByRole('textbox', { name: 'Sample mass' });
    const units = card.getByRole('combobox', { name: 'Mass unit' });
    await field.fill('0001.');
    await field.press('Tab');
    await expect(units).toHaveAttribute('data-slot', 'select-trigger');
    await units.click();
    const drawer = page.getByRole('dialog', { name: 'Mass unit' });
    await drawer.getByRole('option', { name: 'kg', exact: true }).click();
    await expect(drawer).toBeHidden();
    await expect(field).toHaveValue('0001.');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await field.fill('0001.000000000000000001');
    await expect(field).toHaveValue('0001.000000000000000001');
    await field.press('Tab');
    await units.click();
    await drawer.getByRole('option', { name: 'g', exact: true }).click();
    await expect(drawer).toBeHidden();
    await expect(field).toHaveValue('0001.000000000000000001');
    const submitted = await card.locator('form').evaluate((element) => {
        if (!(element instanceof HTMLFormElement)) throw new Error('Expected a native form.');
        return Object.fromEntries(new FormData(element));
    });
    expect(submitted).toEqual({ mass: '1.000000000000000001', unit: 'g' });
    await card.getByRole('button', { name: 'Reset mass and unit' }).click();
    await expect(field).toHaveValue('0.123456789012345678');
    await expect(units).toHaveText('mg');
    await expect(card.getByRole('button', { name: 'Reset mass and unit' })).toHaveAttribute(
        'data-slot',
        'button',
    );
    expect(await page.locator('html').evaluate((html) => html.scrollWidth - html.clientWidth)).toBe(
        0,
    );
});

/**
 * The first example must use the same unit selector as the complete form. At desktop width
 * the list is anchored and closing it returns focus to the button without altering the amount.
 */
test('the weight preview uses the themed unit list on desktop', async ({ page }) => {
    await page.goto('/components/decimal-field');
    const preview = page.locator('iex-decimal-field-preview');
    const units = preview.getByRole('combobox', { name: 'Mass unit' });
    await expect(units).toHaveAttribute('data-slot', 'select-trigger');
    await units.press('Enter');
    const option = page.getByRole('option', { name: 'lb', exact: true });
    await expect(option).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await option.click();
    await expect(units).toHaveText('lb');
    await expect(units).toBeFocused();
    await expect(preview.getByRole('textbox', { name: 'Weight' })).toHaveValue('0.000001250000');
});

/**
 * Use a real keyboard so automatic mask separators and correction focus run in a browser.
 */
test('reveals a collapsed invalid field and submits its corrected unformatted value', async ({
    page,
}) => {
    await page.goto('/components/form#examples');
    const card = page.locator('iex-form-detailed-examples');
    const input = card.getByRole('textbox', { name: 'Canadian postal code' });
    await card.getByText('Delivery address', { exact: true }).click();
    await card.getByRole('button', { name: 'Check format' }).click();
    await card.getByRole('button', { name: /Postal code.*Use all six characters/ }).click();
    await expect(input).toBeFocused();
    await input.pressSequentially('H3Y1K3');
    await expect(input).toHaveValue('H3Y 1K3');
    await expect(card.getByRole('alert')).toHaveCount(0);
    await card.getByRole('button', { name: 'Check format' }).click();
    await expect(card.getByRole('status')).toContainText('Submitted code: H3Y1K3');
});

/**
 * Both UTC choices for a repeated clock reading must be available before review.
 */
test('confirms only the reviewed occurrence of a repeated local time', async ({ page }) => {
    await page.goto('/components/date-picker#examples');
    const range = page.locator('ui-date-time-range');
    const review = range.getByRole('button', { name: 'Review range' });
    await expect(review).toBeDisabled();
    await range.getByRole('button', { name: '2026-11-01T06:30:00.000Z' }).click();
    await review.click();
    await expect(range.getByRole('status')).toContainText('2026-11-01T06:30:00.000Z');
    await range.getByRole('button', { name: 'Confirm range' }).click();
    await expect(page.getByText('Confirmed range:', { exact: false })).toContainText(
        '06:30:00.000Z',
    );
});

/**
 * Holding Enter must not accept a range before the reader can inspect it.
 * Use the current focus for the second activation, without refocusing a locator.
 */
test('keeps the range action focused and waits for a separate confirmation', async ({ page }) => {
    await page.goto('/components/date-picker#examples');
    const range = page.locator('ui-date-time-range');
    const review = range.getByRole('button', { name: 'Review range' });
    const confirm = range.getByRole('button', { name: 'Confirm range' });
    await range.getByRole('button', { name: '2026-11-01T06:30:00.000Z' }).click();
    await expect(review).toBeEnabled();
    await review.focus();
    await expect(review).toBeFocused();
    await page.keyboard.down('Enter');
    try {
        await expect(confirm).toBeFocused();
        await page.keyboard.down('Enter');
        await expect(confirm).toBeFocused();
        await expect(range.getByRole('status')).toContainText('2026-11-01T06:30:00.000Z');
        await expect(page.getByText('Confirmed range:', { exact: false })).toHaveCount(0);
    } finally {
        await page.keyboard.up('Enter');
    }

    await page.keyboard.press('Space');
    await expect(review).toBeFocused();
    await expect(page.getByText('Confirmed range:', { exact: false })).toContainText(
        '06:30:00.000Z',
    );
});
