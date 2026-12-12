import { expect, test } from '@playwright/test';

/**
 * In the compact layout, external labels name the select buttons. Locks have a separate column so
 * the Base field stays aligned without a lock.
 */
test('Customize groups and aligns fields on laptop screens', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/create');
    const fields = page.locator('iex-create-appearance');
    await expect(fields).toBeVisible();
    expect(await fields.getByRole('heading').allTextContents()).toEqual([
        'Colors',
        'Typography',
        'Details',
    ]);
    const controls = fields.getByRole('combobox');
    await expect(controls).toHaveCount(12);
    await page.evaluate(() => document.fonts.ready);
    const truncated = await controls.evaluateAll((buttons) =>
        buttons
            .filter((button) =>
                Array.from(button.querySelectorAll('span')).some(
                    (text) => text.scrollWidth > text.clientWidth,
                ),
            )
            .map((button) => button.getAttribute('aria-label')),
    );
    expect(truncated).toEqual([]);
    const boxes = await controls.evaluateAll((buttons) =>
        buttons.map((button) => button.getBoundingClientRect()),
    );
    const values = boxes.slice(1);
    expect(new Set(values.map((box) => box.x)).size).toBe(1);
    expect(new Set(values.map((box) => box.width)).size).toBe(1);
    expect(boxes[0].width).toBeGreaterThan(values[0].width);
    const locks = fields.getByRole('button', { name: /^Lock / });
    await expect(locks).toHaveCount(10);
    await expect(locks.last()).toBeInViewport({ ratio: 1 });
    await expect(controls.last()).toBeInViewport({ ratio: 1 });
    await fields.getByText('Menu accent', { exact: true }).click();
    await expect(controls.last()).toHaveAttribute('aria-expanded', 'true');
});

/**
 * The three swatches represent the saved base, chart, and accent colors. They must follow the
 * preview mode independently of the site theme.
 */
test('Preset swatches reflect the selected colors and project mode', async ({ page }) => {
    await page.goto('/create?theme=blue&chartColor=rose');
    const fields = page.locator('iex-create-appearance');
    const preset = fields.getByRole('combobox', { name: 'Preset', exact: true });
    await expect(preset).toBeVisible();
    const swatches = preset.locator('.swatch');
    expect(await swatches.count()).toBe(3);
    await expect(swatches.nth(1)).toHaveCSS('background-color', 'rgb(190, 18, 60)');
    await expect(swatches.nth(2)).toHaveCSS('background-color', 'rgb(29, 78, 216)');
    await page.getByRole('button', { name: 'Dark preview' }).click();
    await expect(swatches.nth(1)).toHaveCSS('background-color', 'rgb(253, 164, 175)');
    await expect(swatches.nth(2)).toHaveCSS('background-color', 'rgb(147, 197, 253)');
    await preset.click();
    await page.getByRole('option', { name: 'Maia', exact: true }).click();
    await expect(swatches.nth(2)).toHaveCSS('background-color', 'rgb(253, 164, 175)');
});

/**
 * When the panel is too short for all settings, it must scroll vertically and leave space between
 * the longest label and the next selector.
 */
test('a short Customize panel keeps labels visible and the last lock reachable', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 640 });
    await page.goto('/create');
    const fields = page.locator('iex-create-appearance');
    await expect(fields).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const overflow = await fields.evaluate((panel) => ({
        horizontal: panel.scrollWidth > panel.clientWidth,
        vertical: panel.scrollHeight > panel.clientHeight,
        clipped: Array.from(panel.querySelectorAll('label'))
            .filter((label) => label.scrollWidth > label.clientWidth)
            .map((label) => label.textContent),
    }));
    expect(overflow).toEqual({ horizontal: false, vertical: true, clipped: [] });
    const lock = fields.getByRole('button', { name: 'Lock Menu accent', exact: true });
    await lock.click();
    await expect(fields.getByRole('button', { name: 'Unlock Menu accent' })).toBeInViewport();
});
