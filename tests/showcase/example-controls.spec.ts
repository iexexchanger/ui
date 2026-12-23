import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

/**
 * Each setting opens the iEX UI listbox. Escape leaves the current selection intact
 * and returns focus to its trigger even inside a narrow preview.
 */
for (const [family, label, current] of [
    ['toast', 'Notification placement', 'Bottom right'],
    ['aspect-ratio', 'Frame', '16:9'],
    ['message-scroller', 'Initial position', 'Latest message'],
    ['input', 'Example state', 'Default'],
    ['sidebar', 'Variant', 'Sidebar'],
    ['chart', 'Chart example', 'Interactive'],
    ['typography', 'Text sample', 'Article'],
    ['collapsible', 'Order language', 'العربية'],
]) {
    test(`${family} exposes ${label} as a keyboard-accessible listbox`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 760 });
        await page.goto('/components/' + family);
        if (family === 'message-scroller') {
            await page.getByText('Settings and scroll behavior', { exact: true }).click();
        }
        const trigger = page.getByRole('combobox', { name: label, exact: true });
        await expect(trigger).toBeVisible();
        await expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
        await expect(trigger).toHaveText(current);
        await trigger.press('Enter');
        const list = page.locator('[data-slot="select-list"][role="listbox"]');
        await expect(list).toBeVisible();
        await expect(list.getByRole('option', { name: current, exact: true })).toHaveAttribute(
            'aria-selected',
            'true',
        );
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Escape');
        await expect(list).toBeHidden();
        await expect(trigger).toBeFocused();
        await expect(trigger).toHaveText(current);
    });
}

/**
 * Exercise the actual stack portal after changing the example's position and checkboxes.
 * Physical placement must stay independent of the preview's writing direction.
 */
test('Toast applies the selected placement and expanded state to the live notification', async ({
    page,
}) => {
    await page.goto('/components/toast');
    await page.getByRole('button', { name: 'Right-to-left preview' }).click();
    const example = page.locator('iex-toast-detailed-examples');
    const placement = example.getByRole('combobox', { name: 'Notification placement' });
    await placement.click();
    const options = page.getByRole('option');
    await expect(options).toHaveCount(6);
    await page.getByRole('option', { name: 'Top left', exact: true }).click();
    await expect(placement).toHaveText('Top left');
    await expect(example.locator('ui-checkbox')).toHaveCount(4);
    for (const label of [
        'Rich colors',
        'Expanded stack',
        'Duration indicator',
        'Keep notifications open',
    ]) {
        const check = example.getByRole('checkbox', { name: label });
        await check.press('Space');
        await expect(check).toBeChecked();
    }
    await example.getByRole('button', { name: 'Show notification' }).click();
    const stack = page.locator('[data-ui-toaster-viewport][data-position="top-left"]');
    await expect(stack.locator('ui-toast-item')).toBeVisible();
    await expect(stack).toHaveAttribute('data-expanded', 'true');
    await example.getByRole('button', { name: 'Clear notifications' }).click();
    await expect(stack.locator('ui-toast-item')).toHaveCount(0);
});
