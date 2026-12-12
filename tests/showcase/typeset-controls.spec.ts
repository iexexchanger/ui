import { expect, test } from '@playwright/test';

/**
 * Both groups, all values, and the bottom button must fit on a laptop. Check a long font family
 * name and the shared lock column across groups.
 */
test('Typeset fits fonts and spacing in one panel without clipping', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 708 });
    await page.goto('/typeset?body=times');
    const panel = page.locator('iex-typeset-controls');
    await expect(panel).toBeVisible();
    expect(await panel.getByRole('heading').allTextContents()).toEqual(['Typography', 'Spacing']);
    const fields = panel.getByRole('combobox');
    await expect(fields).toHaveCount(7);
    await expect(panel.getByText('Aa', { exact: true })).toHaveCount(3);
    await expect(panel.getByRole('combobox', { name: 'Heading' }).getByText('Aa')).toHaveCSS(
        'font-family',
        /Times New Roman/,
    );
    await page.evaluate(() => document.fonts.ready);
    const clipped = await fields.evaluateAll((buttons) =>
        buttons
            .filter((button) =>
                Array.from(button.querySelectorAll('span')).some(
                    (text) => text.scrollWidth > text.clientWidth,
                ),
            )
            .map((button) => button.getAttribute('aria-label')),
    );
    expect(clipped).toEqual([]);
    await expect(fields.first()).toBeInViewport({ ratio: 1 });
    await expect(fields.last()).toBeInViewport({ ratio: 1 });
    const locks = panel.getByRole('button', { name: /^Lock / });
    await expect(locks).toHaveCount(7);
    const offsets = await locks.evaluateAll((buttons) =>
        buttons.map((button) => button.getBoundingClientRect().x),
    );
    expect(new Set(offsets).size).toBe(1);
    const shuffle = panel.getByRole('button', { name: 'Shuffle' });
    await expect(shuffle).toBeInViewport({ ratio: 1 });
    const bottom = await fields.last().evaluate((field) => field.getBoundingClientRect().bottom);
    expect(await shuffle.evaluate((button) => button.getBoundingClientRect().top)).toBeGreaterThan(
        bottom,
    );
});

/**
 * Screen readers announce spacing in pixels. These values must follow the document during a size
 * preview and revert when it ends.
 */
test('Typeset associates pixel measurements with the Leading and Flow fields', async ({ page }) => {
    await page.goto('/typeset');
    const panel = page.locator('iex-typeset-controls');
    const leading = panel.getByRole('combobox', { name: 'Leading' });
    const flow = panel.getByRole('combobox', { name: 'Flow' });
    await expect(leading).toHaveAccessibleDescription('26px');
    await expect(flow).toHaveAccessibleDescription('19px');
    await panel.getByText('Size', { exact: true }).click();
    await page.getByRole('option', { name: '18px' }).hover();
    await expect(panel.getByText('32px', { exact: true })).toBeVisible();
    await expect(panel.getByText('23px', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(leading).toHaveAccessibleDescription('26px');
    await expect(flow).toHaveAccessibleDescription('19px');
    await panel.getByRole('combobox', { name: 'Size' }).click();
    await page.getByRole('option', { name: '16px' }).click();
    await expect(leading).toHaveAccessibleDescription('28px');
    await expect(flow).toHaveAccessibleDescription('20px');
});

/**
 * On phones the first font choices must appear immediately. Users should reach the final setting
 * by scrolling the panel alone.
 */
test('Typeset keeps fonts visible and lets mobile users lock Measure', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/typeset');
    await page.getByRole('button', { name: 'Customize', exact: true }).click();
    const panel = page.locator('iex-typeset-controls');
    await expect(panel.getByRole('combobox', { name: 'Heading' })).toBeInViewport({ ratio: 1 });
    await expect(panel.getByRole('combobox', { name: 'Body' })).toBeInViewport({ ratio: 1 });
    await panel.getByRole('button', { name: 'Lock measure' }).click();
    await expect(panel.getByRole('button', { name: 'Unlock measure' })).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    await expect(panel.getByRole('combobox', { name: 'Measure' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await panel.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
});
