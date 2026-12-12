import { expect, test } from '@playwright/test';

/**
 * In both orientations the number sits between equal step targets. Presses update the accessible
 * value and leave the editor ready for typing.
 */
test('Quantity stays centered and its step buttons respect limits and RTL', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/components/number-field');
    const preview = page.locator('#preview');
    const editor = preview.getByRole('spinbutton', { name: 'Quantity' });
    const plus = preview.getByRole('button', { name: 'Increase quantity' });
    const minus = preview.getByRole('button', { name: 'Decrease quantity' });
    await expect(editor).toHaveCSS('text-align', 'center');
    await expect(editor).toHaveAttribute('inputmode', 'numeric');
    await expect(editor).toHaveAccessibleDescription(/0.*99/);
    for (const direction of ['ltr', 'rtl']) {
        if (direction === 'rtl') {
            await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
        }
        await expect(editor).toHaveCSS('direction', direction);
        const left = await minus.boundingBox();
        const right = await plus.boundingBox();
        const input = await editor.boundingBox();
        if (!left || !right || !input) throw new Error('Numeric editor unavailable.');
        expect(left.width).toBeGreaterThanOrEqual(36);
        expect(Math.abs(left.width - right.width)).toBeLessThan(1);
        expect(Math.abs(left.x + right.x + right.width - 2 * input.x - input.width)).toBeLessThan(
            1,
        );
        expect(left.x < right.x).toBe(direction === 'ltr');
        await editor.fill('98');
        await plus.click();
        await expect(editor).toHaveValue('99');
        await expect(editor).toBeFocused();
        await expect(plus).toBeDisabled();
        await minus.click();
        await expect(editor).toHaveValue('98');
        await expect(plus).toBeEnabled();
        await editor.press('Home');
        await expect(minus).toBeDisabled();
    }
});

/**
 * Different help text heights and locales must not shift adjacent fields. On mobile, the entire
 * row and its buttons must fit in the column.
 */
test('numbers in different formats align across rows without clipping', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components/number-field#examples');
    const examples = page.locator('iex-number-field-examples');
    const decimal = examples.locator('#number-decimal');
    const currency = examples.locator('#number-currency');
    await expect(decimal).toHaveValue('1.234,5');
    await expect(currency).toHaveValue('$1,250.75');
    const first = await decimal.boundingBox();
    const second = await currency.boundingBox();
    if (!first || !second) throw new Error('The amount and fraction fields did not render.');
    expect(Math.abs(first.y - second.y)).toBeLessThan(1);
    await decimal.fill('12,');
    await decimal.press('ArrowUp');
    await expect(decimal).toHaveValue('12,01');
    await expect(decimal).toHaveAttribute('aria-valuenow', '12.01');
    await page.setViewportSize({ width: 320, height: 740 });
    await page.getByRole('button', { name: 'Toggle theme', exact: true }).click();
    const sizes = await examples.evaluate((root) => {
        const fields = Array.from(root.querySelectorAll('ui-number-field'));
        return [root, ...fields].map((field) => field.scrollWidth - field.clientWidth);
    });
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1);
});

/**
 * The native form example stores its last submitted value separately. Reset must clear that result
 * so it cannot be mistaken for a new submission.
 */
test('Reset clears the result and restores the form’s initial number', async ({ page }) => {
    await page.goto('/components/number-field#examples');
    const form = page.locator('form').filter({ has: page.locator('#number-native') });
    const editor = form.getByRole('spinbutton');
    const status = form.getByRole('status');
    await expect(editor).toHaveValue('3');
    const initial = await status.innerText();
    await editor.fill('7');
    await form.getByRole('button', { name: 'Read FormData' }).click();
    await expect(status).toContainText('quantity = 7');
    await form.getByRole('button', { name: 'Reset' }).click();
    await expect(editor).toHaveValue('3');
    await expect(status).toHaveText(initial);
});

/**
 * Signal Forms shows an error when focus leaves the group and links it to the editor. A valid
 * value removes the error from its description.
 */
test('Signal Forms explains incomplete input after blur', async ({ page }) => {
    await page.goto('/components/number-field#examples');
    const editor = page.locator('#number-signal');
    await editor.fill('-');
    await page.locator('#number-reactive').focus();
    await expect(editor).toHaveAttribute('aria-invalid', 'true');
    const error = page.locator('iex-number-field-examples [role="alert"]');
    await expect(error).toBeVisible();
    await expect(editor).toHaveAccessibleDescription(/Enter a whole number/);
    await editor.fill('6');
    await expect(error).toHaveCount(0);
    await expect(editor).not.toHaveAttribute('aria-invalid', 'true');
});
