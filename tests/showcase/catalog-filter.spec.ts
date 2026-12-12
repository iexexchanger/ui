import { expect, test } from '@playwright/test';

/**
 * Changing the filter must remove the old section from the bookmark while preserving the page’s
 * other URL parameters.
 */
test('the catalog URL preserves a manual selection across reloads', async ({ page }) => {
    await page.goto('/components?from=docs#forms');
    const filters = page.getByRole('group', { name: 'Filter by section' });
    const all = filters.getByRole('button', { name: 'All', exact: true });
    await expect(page.locator('#forms')).toBeVisible();
    await all.press('Enter');
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/\/components\?from=docs$/);
    await expect(all).toBeFocused();
    await expect(all).toBeInViewport();
    await page.reload();
    await expect(page.locator('#all-components')).toBeVisible();
    const forms = filters.getByRole('button', { name: 'Forms' });
    await forms.click();
    await expect(page).toHaveURL(/\/components\?from=docs#forms$/);
    await expect(forms).toBeInViewport();
    await page.reload();
    await expect(forms).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#forms')).toBeVisible();
});

/**
 * A saved section link still selects its group after the catalog sections merge into a single
 * alphabetical index.
 */
test('a direct link to a former section selects the corresponding group', async ({ page }) => {
    await page.goto('/components#forms');
    const catalog = page.locator('iex-catalog-page article');
    await expect(catalog.locator('#forms')).toBeVisible();
    const filters = catalog.getByRole('group', { name: 'Filter by section' });
    const forms = filters.getByRole('button', { name: 'Forms' });
    await expect(forms).toHaveAttribute('aria-pressed', 'true');
    await expect(catalog.getByRole('link', { name: 'Input', exact: true })).toBeVisible();
    const all = filters.getByRole('button', { name: 'All' });
    await all.press('Enter');
    await expect(all).toBeFocused();
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(forms).toHaveAttribute('aria-pressed', 'false');
    await expect(catalog.locator('#all-components')).toBeVisible();
});

/**
 * The combined section lists each family once. New items must link to the same pages as their
 * marked entries in the full list.
 */
test('the full catalog is alphabetical and marks every new item', async ({ page }) => {
    await page.goto('/components');
    const catalog = page.locator('iex-catalog-page article');
    await expect(catalog.getByRole('heading', { level: 2 })).toHaveText([
        'New Components',
        'All Components',
    ]);
    const names = await catalog.locator('#all-components a').allInnerTexts();
    expect(names.length).toBeGreaterThan(0);
    expect(names).toEqual([...new Set(names)].sort((a, b) => a.localeCompare(b, 'en')));
    const recent = await catalog.locator('#new-components a').allInnerTexts();
    expect(recent.length).toBeGreaterThan(0);
    await expect(catalog.locator('#all-components a[aria-description="New"]')).toHaveText(recent);
});

/**
 * Switching sections narrows the current search results. Clearing the query keeps the selected
 * group accessible on mobile.
 */
test('search works alongside section and new item filters', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/components');
    const catalog = page.locator('iex-catalog-page article');
    const filters = catalog.getByRole('group', { name: 'Filter by section' });
    const search = catalog.getByRole('searchbox', { name: 'Filter components' });
    await expect(filters).toBeVisible();
    await search.fill('table');
    await expect(catalog.locator('.catalog-link').first()).toHaveText('Table');
    await filters.getByRole('button', { name: 'New' }).click();
    await expect(catalog.getByRole('link', { name: 'Table', exact: true })).toHaveCount(0);
    await expect(catalog.getByRole('link', { name: 'Data Table', exact: true })).toBeVisible();
    await search.clear();
    await expect(catalog.locator('#new-components')).toBeVisible();
    await expect(catalog.locator('#all-components')).toHaveCount(0);
    await filters.getByRole('button', { name: 'Forms' }).click();
    await expect(catalog.locator('#forms')).toBeVisible();
    await search.fill('no_such_component_xyz');
    await expect(catalog.getByRole('status')).toContainText('No results');
    await search.clear();
    await expect(catalog.locator('#forms')).toBeVisible();
    await filters.getByRole('button', { name: 'All' }).click();
    await expect(catalog.locator('#all-components')).toBeVisible();
});

/**
 * Compares usable menu width in the catalog and on component pages. Following a link must not
 * shift the column. On tablets the menu opens separately to preserve content width.
 */
test('the Components sidebar grows with the viewport and keeps its width across navigation', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components');
    const sidebar = page.locator('aside.site-sidebar');
    const catalog = page.locator('#all-components');
    await expect(catalog).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const desktop = await sidebar.boundingBox();
    expect(desktop?.width).toBeGreaterThanOrEqual(272);
    await catalog.getByRole('link', { name: 'Button', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Button', level: 1 })).toBeVisible();
    expect((await sidebar.boundingBox())?.width).toBe(desktop?.width);

    for (const width of [1280, 1200, 1024]) {
        await page.setViewportSize({ width, height: 800 });
        await expect
            .poll(async () => (await sidebar.boundingBox())?.width)
            .toBeGreaterThanOrEqual(240);
        expect((await page.locator('.docs-article').boundingBox())?.width).toBeGreaterThanOrEqual(
            640,
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.setViewportSize({ width: 1023, height: 800 });
    await expect(sidebar).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
});

/**
 * Angular reuses the page when navigating from a bookmark to the catalog root. Back and Forward
 * must restore the correct section.
 */
test('group selection follows URL changes within the same catalog', async ({ page }) => {
    await page.goto('/components');
    const filters = page.getByRole('group', { name: 'Filter by section' });
    const forms = filters.getByRole('button', { name: 'Forms' });
    const all = filters.getByRole('button', { name: 'All', exact: true });
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    // Anchor navigation adds a history entry. RouterLink may replace the current entry when
    // removing the fragment, so test history before clearing the filter via the header link.
    await page.goto('/components#forms');
    await expect(forms).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await expect(page).toHaveURL(/\/components$/);
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await page.goForward();
    await expect(page).toHaveURL(/\/components#forms$/);
    await expect(forms).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('banner').getByRole('link', { name: 'Components', exact: true }).click();
    await expect(page).toHaveURL(/\/components$/);
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#all-components')).toBeVisible();
});

/**
 * On wide screens the catalog and table of contents share the center of the available space. Empty
 * results must not move search or the title.
 */
test('the catalog centers between the menu and the edge of the screen', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    await page.goto('/components');
    const catalog = page.locator('iex-catalog-page');
    const search = catalog.getByRole('searchbox', { name: 'Filter components' });
    await expect(catalog.locator('#all-components')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const sidebar = await page.locator('aside.site-sidebar').boundingBox();
    const layout = await catalog.boundingBox();
    const field = await search.boundingBox();
    if (!sidebar || !layout || !field) throw new Error('Could not determine the catalog bounds.');
    const left = layout.x - sidebar.x - sidebar.width;
    const right =
        (await page.evaluate(() => document.documentElement.clientWidth)) - layout.x - layout.width;
    expect(left).toBeGreaterThan(100);
    expect(left).toBeCloseTo(right, 0);
    await search.fill('no-matching-component');
    await expect(catalog.getByRole('status')).toBeVisible();
    expect(await search.boundingBox()).toEqual(field);
    expect(await page.locator('aside.site-sidebar').boundingBox()).toEqual(sidebar);
});
