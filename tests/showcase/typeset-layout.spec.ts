import { expect, test } from '@playwright/test';

/**
 * The settings boundary stays in place when switching editors. The document scrolls independently
 * so font selection and export remain available while reading.
 */
test('the editors share a common width and keep tools on screen', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/create');
    const create = page.getByRole('region', { name: 'Customize' });
    await expect(create).toBeVisible();
    const initial = await create.boundingBox();
    const tools = page.getByRole('navigation', { name: 'Design tools' });
    await tools.getByRole('link', { name: 'Typeset' }).click();
    const document = page.getByRole('region', { name: 'docs sample' });
    await expect(document).toBeVisible();
    const settings = page.locator('iex-typeset-controls');
    await expect(settings).toBeVisible();
    const controls = await settings.boundingBox();
    if (!initial || !controls) throw new Error('Editor settings did not appear.');
    expect(controls.x).toBe(initial.x);
    expect(Math.abs(controls.width - initial.width)).toBeLessThanOrEqual(1);
    expect(controls.y + controls.height).toBe(initial.y + initial.height);
    const preview = page.getByRole('region', { name: 'Live preview' });
    const area = await preview.boundingBox();
    expect(area?.x).toBe(initial.x + initial.width);
    await document.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect.poll(() => document.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'Get code' })).toBeInViewport({ ratio: 1 });
    await expect(settings.getByRole('combobox', { name: 'Heading' })).toBeInViewport({ ratio: 1 });
    await expect(settings.getByRole('combobox', { name: 'Measure' })).toBeInViewport({ ratio: 1 });
    expect(await settings.boundingBox()).toEqual(controls);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

/**
 * All eight formats must be accessible without horizontal swiping, even on a phone. The expanded
 * editor must let users read the beginning of the document and change its font.
 */
test('all Typeset samples are visible without horizontal scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/typeset?item=tailwind');
    const samples = page.getByRole('group', { name: 'Sample', exact: true });
    await expect(samples.getByRole('button')).toHaveCount(8);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 768, 1024, 1280]) {
        await page.setViewportSize({ width, height: 740 });
        expect(await samples.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        for (const button of await samples.getByRole('button').all()) {
            await expect(button).toBeInViewport({ ratio: 0.99 });
        }
        await expect(page.getByRole('link', { name: 'Open preview in new tab' })).toBeInViewport();
        await expect(page.getByRole('button', { name: 'Toggle typeset theme' })).toBeInViewport();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.setViewportSize({ width: 320, height: 740 });
    await page.getByRole('button', { name: 'Customize' }).click();
    await expect(page.getByRole('combobox', { name: 'Body', exact: true })).toBeInViewport();
    await expect(
        page.getByRole('heading', { name: 'Typography with Tailwind CSS' }),
    ).toBeInViewport();
});

/**
 * At widths between tablet and laptop, the eight buttons wrap to two rows. The header and document
 * must leave button edges and focus indicators visible.
 */
test('the Typeset switcher stays clear of the header and document', async ({ page }) => {
    await page.setViewportSize({ width: 1120, height: 740 });
    await page.goto('/typeset');
    const samples = page.getByRole('group', { name: 'Sample', exact: true });
    await expect(samples).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const header = await page.getByRole('banner').boundingBox();
    const group = await samples.boundingBox();
    const preview = await page.getByRole('region', { name: 'Live preview' }).boundingBox();
    if (!header || !group || !preview) throw new Error('A Typeset region is missing.');
    expect(group.y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(group.y + group.height).toBeLessThanOrEqual(preview.y);
});
