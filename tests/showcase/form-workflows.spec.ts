import { expect, test } from '@playwright/test';

/**
 * A unit change must not infer a conversion or erase an unfinished decimal edit.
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
    await units.selectOption('kg');
    await expect(field).toHaveValue('0001.');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await field.fill('0001.000000000000000001');
    await expect(field).toHaveValue('0001.000000000000000001');
    await field.press('Tab');
    await units.selectOption('g');
    await expect(field).toHaveValue('0001.000000000000000001');
    const submitted = await card.locator('form').evaluate((element) => {
        if (!(element instanceof HTMLFormElement)) throw new Error('Expected a native form.');
        return Object.fromEntries(new FormData(element));
    });
    expect(submitted).toEqual({ mass: '1.000000000000000001', unit: 'g' });
    await card.getByRole('button', { name: 'Reset mass and unit' }).click();
    await expect(field).toHaveValue('0.123456789012345678');
    await expect(units).toHaveValue('mg');
    expect(await page.locator('html').evaluate((html) => html.scrollWidth - html.clientWidth)).toBe(
        0,
    );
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
