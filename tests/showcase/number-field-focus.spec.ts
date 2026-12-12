import { expect, test } from '@playwright/test';

/**
 * WebKit on macOS requires Option+Tab to reach buttons. Add Shift to the same shortcut to navigate
 * backward.
 */
function fieldTraversal(browserName: string, backwards = false): string {
    const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    return backwards ? `Shift+${tab}` : tab;
}

/**
 * Exercises native button activation by keyboard in both directions. The final step disables the
 * button. Focus must return to the editor so arrow keys can adjust the number without another trip
 * through the page.
 */
for (const { start, action, direction, bound, reverse } of [
    { start: '23', action: 'Enter', direction: 'increment', bound: '24', reverse: 'ArrowDown' },
    { start: '1', action: 'Space', direction: 'decrement', bound: '0', reverse: 'ArrowUp' },
]) {
    test(`Number Field restores editor focus after stepping to ${bound} with ${action}`, async ({
        page,
        browserName,
    }) => {
        await page.goto('/');
        await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
        const field = page
            .locator('ui-number-field')
            .filter({ has: page.getByRole('spinbutton', { name: 'Seats' }) });
        const editor = field.getByRole('spinbutton');
        const button = field.locator(`[data-slot="number-field-${direction}"]`);
        await editor.fill(start);
        await editor.press(fieldTraversal(browserName, direction === 'decrement'));
        await expect(button).toBeFocused();
        await page.keyboard.press(action);
        await expect(editor).toHaveValue(bound);
        await expect(button).toBeDisabled();
        await expect(editor).toBeFocused();
        await page.keyboard.press(reverse);
        await expect(editor).toHaveValue(start);
        await expect(button).toBeEnabled();
    });
}

/**
 * The editor clamps the entered value on blur. The button that would exceed the maximum must
 * become unavailable before the browser chooses the next Tab target.
 */
test('Number Field skips the disabled step when the value exceeds the upper limit', async ({
    page,
    browserName,
}) => {
    await page.goto('/');
    await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    const editor = page.getByRole('spinbutton', { name: 'Seats' });
    await editor.fill('25');
    await expect(editor).toHaveAttribute('aria-valuenow', '25');
    await editor.press(fieldTraversal(browserName));
    await expect(editor).toHaveValue('24');
    await expect(page.getByRole('slider', { name: 'Seats' })).toBeFocused();
});
