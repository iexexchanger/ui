import { expect, test } from '@playwright/test';
import { chooseOption } from '../helpers/ui-actions';

/**
 * Checks the frame’s CSS geometry, including at the showcase’s mobile width.
 */
test('Aspect Ratio changes proportions inside a narrow card', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto('/components/aspect-ratio');
    const preview = page.locator('#preview');
    const frame = preview.locator('ui-aspect-ratio');
    /**
     * Measures the frame again after a ratio change.
     * @returns The rendered width-to-height ratio in the current frame.
     */
    const ratio = async (): Promise<number> =>
        frame.evaluate((node) => {
            const rect = node.getBoundingClientRect();
            return rect.width / rect.height;
        });
    await expect.poll(ratio).toBeCloseTo(16 / 9);
    await chooseOption(page, preview.getByRole('combobox', { name: 'Frame' }), '3:4');
    await expect.poll(ratio).toBeCloseTo(0.75);
    expect(await frame.evaluate((node) => node.getBoundingClientRect().right)).toBeLessThanOrEqual(
        320,
    );
});

/**
 * The pointer moves outside the narrow handle. After cancellation, arrow keys must follow the
 * nearest dir attribute, including RTL.
 */
test('Resizable retains pointer capture and cancels the resize on Escape', async ({ page }) => {
    await page.goto('/components/resizable');
    const preview = page.locator('#preview');
    const handle = preview.getByRole('separator', { name: 'Files' });
    await handle.scrollIntoViewIfNeeded();
    const bounds = await handle.boundingBox();
    if (!bounds) {
        throw new Error('No visible panel separator found.');
    }
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    try {
        await page.mouse.move(x + 60, y);
        await expect
            .poll(async () => Number(await handle.getAttribute('aria-valuenow')))
            .toBeGreaterThan(40);
        await page.keyboard.press('Escape');
        await expect(handle).toHaveAttribute('aria-valuenow', '40');
    } finally {
        await page.mouse.up();
    }
    await preview.evaluate((node) => node.setAttribute('dir', 'rtl'));
    await handle.press('ArrowLeft');
    await expect(handle).toHaveAttribute('aria-valuenow', '45');
    await preview.getByRole('checkbox', { name: 'Stack vertically' }).check();
    await expect(handle).toHaveAttribute('aria-orientation', 'horizontal');
    await handle.press('ArrowUp');
    await expect(handle).toHaveAttribute('aria-valuenow', '40');
});

/**
 * Changing chart type must preserve the selected data point’s value.
 */
test('Chart synchronizes keyboard selection with the data table', async ({ page }) => {
    await page.goto('/components/chart');
    const preview = page.locator('#preview');
    const slider = preview.getByRole('slider', { name: 'Weekly visits' });
    await slider.press('Home');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Mon — 65');
    await preview.getByRole('button', { name: /^bar$/i }).click();
    await expect(preview.locator('[data-slot="chart-bars"]')).toHaveCount(1);
    await expect(slider).toHaveAttribute('aria-valuetext', 'Mon — 65');
    await preview.getByRole('button', { name: 'Data table' }).click();
    const table = preview.getByRole('table', { name: 'Weekly visits' });
    await expect(table.getByRole('row')).toHaveCount(7);
    await expect(table.getByRole('row').first()).toContainText('65');
});

/**
 * Use the browser’s image decoder and canvas to verify the full path from source to PNG.
 */
test('Image Cropper exports the crop and restores the original zoom', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/components/image-cropper');
    const preview = page.locator('#preview');
    const frame = preview.getByRole('group', { name: 'Crop image' });
    const slider = preview.getByRole('slider', { name: /Zoom/ });
    await expect(slider).toBeEnabled();
    await frame.press('=');
    await expect(slider).toHaveAttribute('aria-valuetext', '110%');
    await preview.getByRole('button', { name: 'Create PNG' }).click();
    await expect(preview.getByRole('status')).toHaveText(/320 × 240 PNG · [1-9]\d* bytes/);
    await preview.getByRole('button', { name: 'Reset' }).click();
    await expect(slider).toHaveAttribute('aria-valuetext', '100%');
});
