import { expect, test } from '@playwright/test';

/**
 * The article’s bottom edge must not pull the menu upward. At the end of the page the selected
 * item and both footer links beside the panel must remain accessible.
 */
test('the menu stays below the header when scrolling to the footer', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    await page.goto('/components/data-table');
    const sidebar = page.locator('aside.site-sidebar');
    const current = sidebar.locator('[aria-current="page"]');
    await expect(current).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#api-reference')).toBeAttached();
    // The API response can precede the lazy example. Its tables determine the final
    // document height, so the first scroll must use the fully rendered article.
    await expect(page.locator('#examples ui-data-table').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const initial = await sidebar.boundingBox();
    const active = await current.boundingBox();
    const footer = page.getByRole('contentinfo');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    // In WebKit the footer’s bottom padding can end at a fractional coordinate. Check that the
    // document reaches the end and all content is visible.
    await expect
        .poll(() =>
            page.evaluate(() => {
                const root = document.documentElement;
                return Math.round(root.scrollTop) + root.clientHeight === root.scrollHeight;
            }),
        )
        .toBe(true);
    await expect(footer.getByRole('paragraph')).toBeInViewport({ ratio: 1 });
    expect(await sidebar.boundingBox()).toEqual(initial);
    expect(await current.boundingBox()).toEqual(active);
    const header = await page.getByRole('banner').boundingBox();
    const credit = await footer.boundingBox();
    if (!initial || !header || !credit)
        throw new Error('Documentation shell bounds not found.');
    expect(initial.y).toBe(header.y + header.height);
    expect(initial.y + initial.height).toBe(800);
    expect(credit.x).toBeGreaterThanOrEqual(initial.x + initial.width);
    await expect(footer.getByRole('link', { name: 'iEX UI', exact: true })).toBeInViewport({
        ratio: 1,
    });
});

/**
 * The menu and header stay at the viewport edges. After a section change the content keeps the
 * same width and center within the available space.
 */
test('sections share a wide sidebar and a centered content container', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    await page.goto('/components');
    const sidebar = page.locator('aside.site-sidebar');
    const header = page.getByRole('banner');
    await expect(sidebar.getByRole('link', { name: 'Introduction' })).toBeVisible();
    const initial = await sidebar.boundingBox();
    const catalog = await page.locator('iex-catalog-page').boundingBox();
    if (!initial || !catalog) throw new Error('Menu and catalog not found.');
    expect(initial.x).toBe(0);
    expect(initial.width).toBeGreaterThanOrEqual(304);
    expect(catalog.width).toBe(960);
    for (const [name, path] of [
        ['Docs', '/docs/introduction'],
        ['Examples', '/examples'],
        ['Components', '/components'],
    ] as const) {
        await header.getByRole('link', { name, exact: true }).click();
        await expect(page).toHaveURL(path);
        await expect(page.locator('main h1').first()).toBeVisible();
        expect(await sidebar.boundingBox()).toEqual(initial);
        const main = await page.getByRole('main').boundingBox();
        const actions = await header.getByRole('link', { name: 'Get started' }).boundingBox();
        if (!main || !actions) throw new Error('Documentation regions not found.');
        expect(main.x).toBe(catalog.x);
        expect(main.width).toBe(catalog.width);
        const width = await page.evaluate(() => document.documentElement.clientWidth);
        expect(width - main.x - main.width).toBeCloseTo(main.x - initial.width, 0);
        expect(width - actions.x - actions.width).toBeLessThanOrEqual(40);
    }
});

/**
 * Direct links open several page layouts, including a document without a right-hand table of
 * contents. Every section must use the same top offset for its first heading.
 */
test('components, guides, and galleries share the same alignment', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    for (const route of [
        '/components/aspect-ratio',
        '/docs',
        '/docs/changelog',
        '/docs/ui-sdk',
        '/docs/theme-builder',
        '/examples',
        '/foundations',
        '/forms',
        '/overlays',
        '/data-display',
    ]) {
        await page.goto(route);
        const heading = page.locator('main h1').first();
        await expect(heading).toBeVisible();
        const main = await page.getByRole('main').boundingBox();
        const sidebar = await page.locator('aside.site-sidebar').boundingBox();
        const title = await heading.boundingBox();
        if (!main || !sidebar || !title) throw new Error('Heading not found for ' + route);
        const width = await page.evaluate(() => document.documentElement.clientWidth);
        expect(main.width, route).toBe(960);
        expect(title.x, route).toBeCloseTo((width + sidebar.width - main.width) / 2, 0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBe(width);
    }
});

/**
 * Clicking the visible portion of the last row must not center it in the list. Allow just enough
 * scrolling to reveal the focused edge.
 */
test('selecting a partially visible row does not scroll the list by half a screen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/components');
    const sidebar = page.locator('aside.site-sidebar');
    const link = sidebar.locator('a[href="/components/data-table"]');
    await expect(link).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const clipped = 6;
    const before = await link.evaluate((item, hidden) => {
        const menu = item.closest('aside');
        if (!menu) throw new Error('Sidebar not found.');
        menu.scrollTop +=
            item.getBoundingClientRect().bottom - menu.getBoundingClientRect().bottom - hidden;
        return menu.scrollTop;
    }, clipped);
    const box = await link.boundingBox();
    if (!box) throw new Error('The table link is hidden.');
    // Use coordinates to preserve partial visibility. Locator.click scrolls the link into view
    // first and would hide the regression.
    await page.mouse.click(box.x + 30, box.y + box.height / 2);
    await expect(page).toHaveURL('/components/data-table');
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(link).toBeInViewport({ ratio: 1 });
    const after = await sidebar.evaluate((menu) => menu.scrollTop);
    expect(Math.abs(after - before)).toBeLessThanOrEqual(clipped + 1);
});

/**
 * The sidebar is hidden on narrow pages and cannot be measured until it appears. Reveal the
 * current item once, then respect manual scrolling across further resizes.
 */
test('the sidebar reveals the selected item once when switching from mobile to a wide screen', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 768 });
    await page.goto('/components/time-input');
    const sidebar = page.locator('aside.site-sidebar');
    const current = sidebar.locator('a[aria-current="page"]');
    await expect(current).toHaveAttribute('href', '/components/time-input');
    await expect(sidebar).toBeHidden();
    await page.evaluate(() => document.fonts.ready);

    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(current).toBeInViewport({ ratio: 1 });
    const before = await sidebar.evaluate((menu) => {
        menu.scrollTop = 145;
        return menu.scrollTop;
    });
    await expect(current).not.toBeInViewport();
    await page.setViewportSize({ width: 1440, height: 900 });
    // Wait for ResizeObserver delivery and the next frame after layout recalculation.
    const after = await sidebar.evaluate(
        (menu) =>
            new Promise<number>((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(() => resolve(menu.scrollTop)));
            }),
    );
    expect(after).toBe(before);
});

/**
 * RTL moves the column to the right. The English footer sentence must still end with a period to
 * the right of its last letter.
 */
test('English footer text reads left to right in RTL', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 768 });
    await page.goto('/docs/introduction');
    await page.evaluate(() => {
        document.documentElement.dir = 'rtl';
    });
    const sidebar = page.locator('aside.site-sidebar');
    const footer = page.getByRole('contentinfo');
    const credit = footer.getByRole('paragraph');
    await expect(sidebar).toBeVisible();
    await credit.scrollIntoViewIfNeeded();
    const column = await sidebar.boundingBox();
    const bounds = await footer.boundingBox();
    if (!column || !bounds) throw new Error('Footer and sidebar not found.');
    expect(column.width).toBe(320);
    expect(bounds.x + bounds.width).toBeCloseTo(column.x, 0);
    const punctuation = await credit.evaluate((line) => {
        const text = line.lastChild;
        const end = text?.textContent?.trimEnd().length ?? 0;
        if (!text || end < 2 || text.textContent?.[end - 1] !== '.') {
            throw new Error('The English footer text must end with a period.');
        }
        const range = document.createRange();
        range.setStart(text, end - 2);
        range.setEnd(text, end - 1);
        const letter = range.getBoundingClientRect().left;
        range.setStart(text, end - 1);
        range.setEnd(text, end);
        return range.getBoundingClientRect().left - letter;
    });
    expect(punctuation).toBeGreaterThan(0);
});
