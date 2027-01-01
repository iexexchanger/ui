import { expect, test } from '@playwright/test';

/**
 * Committing with Tab requires a native focus change and the standard RangeValueAccessor. Arrow
 * keys must not update the model early.
 */
test('Slider commits a numeric value when Tab moves focus away', async ({ page, browserName }) => {
    await page.goto('/components/slider');
    const preview = page.locator('#preview');
    const slider = preview.getByRole('slider', { name: 'Volume' });
    const saved = preview.getByRole('status');
    await expect(saved).toHaveText('Saved: 50%');
    await slider.press('ArrowRight');
    await expect(slider).toHaveValue('51');
    await expect(saved).toHaveText('Saved: 50%');
    // On macOS, Option+Tab includes all native controls in Safari’s tab order.
    const nextControl =
        browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    await slider.press(nextControl);
    await expect(preview.getByRole('slider', { name: 'Gain' })).toBeFocused();
    await expect(saved).toHaveText('Saved: 51%');
});

/**
 * Compares native multiple selection with single selection bound through Signal Forms.
 */
test('Native Select preserves dropdown and multi-select list semantics', async ({ page }) => {
    await page.goto('/components/native-select');
    const preview = page.locator('#preview');
    await preview.getByRole('combobox', { name: 'Interface language' }).selectOption('ar');
    await expect(preview.getByRole('status')).toHaveText('Locale: ar');
    const formats = preview.getByRole('listbox', { name: 'Export formats' });
    await formats.selectOption(['csv', 'pdf']);
    await expect(formats).toHaveValues(['csv', 'pdf']);
});

/**
 * Checks step size, seconds, and native HTML form reset without an application reset handler.
 */
test('Time Input validates the step in seconds and resets local time', async ({ page }) => {
    await page.goto('/components/time-input');
    const preview = page.locator('#preview');
    const start = preview.getByLabel('Start time');
    await start.fill('09:35');
    expect(await start.evaluate((element) => element.matches(':invalid'))).toBe(true);
    await start.fill('09:45');
    expect(await start.evaluate((element) => element.matches(':valid'))).toBe(true);
    await preview.getByRole('button', { name: 'Reset times' }).click();
    await expect(start).toHaveValue('09:30');
    await expect(preview.getByLabel('Reminder')).toHaveValue('09:29:30');
    await preview.evaluate((element) => element.setAttribute('dir', 'rtl'));
    await expect(preview.locator('#time-input-start-help')).toHaveCSS('direction', 'ltr');
});

/**
 * Playwright cannot drive the system color dialog. Resume from its native input event and verify
 * the write back to Signal Forms.
 */
test('Color Picker displays the color code and restores the swatch', async ({ page }) => {
    await page.goto('/components/color-picker');
    const preview = page.locator('#preview');
    const color = preview.getByLabel('Accent color');
    await color.fill('#078261');
    await expect(preview.getByRole('status')).toHaveText('#078261');
    await preview.getByRole('button', { name: 'Restore color' }).click();
    await expect(color).toHaveValue('#3453a4');
});

/**
 * Use the browser’s form data to check confirmation, duplicate rejection, and reset. An
 * unconfirmed tag must stay out of submission.
 */
test('Token Input serializes confirmed tags and restores selection', async ({ page }) => {
    await page.goto('/components/token-input');
    const preview = page.locator('#preview');
    const input = preview.getByRole('textbox', { name: 'Topics' });
    await input.fill('Forms');
    await input.press('Enter');
    await expect(preview.getByRole('button', { name: 'Remove Forms' })).toBeVisible();
    await input.fill('Angular');
    await input.press('Enter');
    await expect(input).toHaveValue('');
    await input.fill('Draft');
    const values = await preview.locator('form').evaluate((element) => {
        if (!(element instanceof HTMLFormElement)) throw new Error('Expected an HTML form.');
        return new FormData(element).getAll('topic');
    });
    expect(values).toEqual(['Angular', 'TypeScript', 'Forms']);
    await preview.getByRole('button', { name: 'Remove Angular' }).click();
    await expect(input).toBeFocused();
    await preview.getByRole('button', { name: 'Reset topics' }).click();
    await expect(input).toHaveValue('');
    await expect(preview.getByRole('button', { name: 'Remove Angular' })).toBeVisible();
    await expect(preview.getByRole('button', { name: 'Remove Forms' })).toHaveCount(0);
    await preview.evaluate((element) => element.setAttribute('dir', 'rtl'));
    await expect(preview.locator('output')).toHaveText('2 / 5');
    await expect(preview.locator('output')).toHaveCSS('direction', 'ltr');
    await input.fill('Testing');
    await input.press('Enter');
    await expect(preview.locator('output')).toHaveText('3 / 5');
    await preview.getByRole('button', { name: 'Reset topics' }).click();
    await expect(preview.locator('output')).toHaveText('2 / 5');
    await preview.getByRole('button', { name: 'Remove Angular' }).click();
    await expect(preview.locator('output')).toHaveText('1 / 5');
});
