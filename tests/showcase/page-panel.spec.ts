import { expect, test } from '@playwright/test';

test('changing the review filter swaps the grid for the empty slot and back', async ({ page }) => {
    await page.goto('/components/layout#examples');
    const example = page.locator('iex-layout-detailed-examples');
    await expect(example.getByText('Release notes', { exact: true })).toBeVisible();
    await example.getByRole('button', { name: 'Archived' }).click();
    await expect(example.getByText('No archived documents.')).toBeVisible();
    await expect(example.getByText('Release notes', { exact: true })).toBeHidden();
    await example.getByRole('button', { name: 'All', exact: true }).click();
    await expect(example.getByText('Release notes', { exact: true })).toBeVisible();
});

test('a phone uses separate filter and detail panels without losing the current note', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/page-panel#examples');
    const example = page.locator('iex-page-panel-detailed-examples');
    const filters = example.getByRole('button', { name: 'Filter documents' });
    await filters.click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Find a document').fill('launch');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(filters).toBeFocused();
    await example.getByRole('button', { name: 'Launch plan' }).click();
    const note = dialog.getByRole('textbox', { name: 'Review note' });
    await note.fill('Follow up on Friday');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await example.getByRole('button', { name: 'Document details' }).click();
    await expect(note).toHaveValue('Follow up on Friday');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('a long drawer heading wraps inside the phone panel in both directions', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/page-panel#examples');
    const example = page.locator('iex-page-panel-detailed-examples');
    await example.getByRole('button', { name: 'Filter documents' }).click();
    const dialog = page.getByRole('dialog');
    const title = dialog.locator('ui-drawer-title');
    await expect(title).toBeVisible();
    for (const direction of ['ltr', 'rtl']) {
        await dialog.evaluate((element, dir) => {
            element.setAttribute('dir', dir);
        }, direction);
        // Stress the projected text without changing the public demo or its translated copy.
        await title.evaluate((element) => {
            element.textContent = 'DocumentFilterName'.repeat(7);
        });
        expect(await title.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(
            0,
        );
        expect(await dialog.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(
            0,
        );
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
});
