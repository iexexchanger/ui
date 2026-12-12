import { expect, test } from '@playwright/test';

/**
 * The theme settings, buttons, and examples fill the workspace. Scrolling a long collection must
 * keep the header, controls, and export action in place.
 */
test('the project panel sits flush against the header and stays put while examples scroll', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/create');
    const panel = page.getByRole('region', { name: 'Customize' });
    const preview = page.getByRole('region', { name: 'Live preview' });
    const create = panel.getByRole('button', { name: 'Create Project', exact: true });
    await expect(preview.locator('ui-calendar')).toBeVisible();
    const header = await page.getByRole('banner').boundingBox();
    if (!header) throw new Error('Showcase header not found.');
    const top = header.y + header.height;
    const initial = await panel.boundingBox();
    expect(initial).toEqual({ x: 0, y: top, width: 288, height: 768 - top });
    const action = await create.boundingBox();
    await expect(create).toBeInViewport({ ratio: 1 });
    await preview.evaluate((area) => area.scrollTo(0, area.scrollHeight));
    await expect.poll(() => preview.evaluate((area) => area.scrollTop)).toBeGreaterThan(0);
    expect(await panel.boundingBox()).toEqual(initial);
    expect(await create.boundingBox()).toEqual(action);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

/**
 * Collections remain available after opening a single component. Search lists components only and
 * does not duplicate the controls above the canvas.
 */
test('users can open Dashboard and Styles directly from a component', async ({ page }) => {
    await page.goto('/create?sample=button&theme=rose');
    const dashboard = page.getByRole('button', { name: 'Dashboard', exact: true });
    const styles = page.getByRole('button', { name: 'Styles', exact: true });
    const finder = page.getByRole('combobox', { name: 'Preview example' });
    await expect(finder).toContainText('Button');
    await expect(dashboard).toHaveAttribute('aria-pressed', 'false');
    await expect(styles).toHaveAttribute('aria-pressed', 'false');
    await styles.click();
    await expect(page).toHaveURL(/sample=preview(&|$)/);
    await expect(styles).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('textbox', { name: 'Project name' })).toBeVisible();
    await expect(finder).toContainText('Components');
    await finder.click();
    const search = page.getByRole('combobox', { name: 'Find a component' });
    await search.fill('Preview 01');
    await expect(page.getByText('No components found', { exact: true })).toBeVisible();
    await search.press('Escape');
    await dashboard.click();
    await expect(dashboard).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/\/create\?theme=rose$/);
    await expect(page.getByRole('heading', { name: 'Total visits' })).toBeVisible();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(styles).toHaveAttribute('aria-pressed', 'true');
});

/**
 * A long component name has its own field. On narrow screens the settings menu must neither cover
 * the tools nor push them offscreen.
 */
test('all actions remain available with a long component name on phones and tablets', async ({
    page,
}) => {
    await page.goto('/create?sample=navigation-menu');
    const finder = page.getByRole('combobox', { name: 'Preview example' });
    await expect(finder).toContainText('Navigation Menu');
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1024, 900, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 800 });
        for (const label of ['Create Project', 'Share', 'Right-to-left', 'Dark preview']) {
            await expect(page.getByRole('button', { name: label, exact: true })).toBeInViewport({
                ratio: 1,
            });
        }
        await expect(page.getByRole('link', { name: 'Open docs' })).toBeInViewport({ ratio: 1 });
        await expect(finder).toBeInViewport({ ratio: 1 });
        const label = finder.getByText('Navigation Menu', { exact: true });
        expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
});

/**
 * Changing the theme preserves the visible portion of a long example. Switching collections and
 * undoing that change both show the first card.
 */
test('only changing the example returns the preview to the top', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 820 });
    await page.goto('/create');
    const preview = page.getByRole('region', { name: 'Live preview' });
    await expect(preview.locator('ui-calendar')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await preview.evaluate((area) => area.scrollTo(0, 400));
    await page.getByRole('button', { name: 'Dark preview' }).click();
    await expect(preview).toHaveAttribute('data-theme', 'dark');
    expect(await preview.evaluate((area) => area.scrollTop)).toBe(400);
    await page.getByRole('button', { name: 'Styles', exact: true }).click();
    await expect(preview.getByRole('heading', { name: 'Typography' })).toBeInViewport();
    await preview.evaluate((area) => area.scrollTo(0, 400));
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(preview.getByRole('heading', { name: 'Total visits' })).toBeInViewport();
});
