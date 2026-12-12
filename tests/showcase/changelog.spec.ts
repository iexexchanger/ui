import { expect, test } from '@playwright/test';

/**
 * Users can share a filtered feed. Clearing the query must preserve unrelated route parameters and
 * keep focus in search.
 */
test('the changelog stores search in the URL and restores results', async ({ page }) => {
    await page.goto('/docs/changelog?from=docs');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1, name: 'Changelog' })).toBeVisible();
    const search = main.getByRole('searchbox', { name: 'Search changelog' });
    const entries = main.locator('article time[datetime]');
    await expect(entries.first()).toBeVisible();
    const total = await entries.count();
    await search.fill('missing-entry-012');
    await expect(page).toHaveURL(/[?&]q=missing-entry-012/);
    await expect(main.getByRole('heading', { name: 'No matching changes' })).toBeVisible();
    await expect(entries).toHaveCount(0);
    await page.reload();
    await expect(search).toHaveValue('missing-entry-012');
    await main.getByRole('button', { name: 'Reset filters' }).click();
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
    await expect(page).toHaveURL(/\/docs\/changelog\?from=docs$/);
    await expect(entries).toHaveCount(total);
});

/**
 * The Chart and Create entries share a type and are both published. The drafts filter hides both.
 * Searching published entries distinguishes them by their details, even after a reload.
 */
test('type, component, and status filters work together and survive reloads', async ({
    page,
}) => {
    await page.goto('/docs/changelog');
    const main = page.getByRole('main');
    const type = main.getByRole('combobox', { name: 'Filter by type' });
    const component = main.getByRole('combobox', { name: 'Filter by component' });
    const status = main.getByRole('combobox', { name: 'Filter by status' });
    const note = main.locator('#charts-series-and-polar');
    const create = main.locator('#create-angular-design');
    await type.selectOption('feature');
    await component.selectOption('chart');
    await expect(note).toBeVisible();
    await expect(create).toBeVisible();
    await expect(main.locator('#data-table-keyboard-focus')).toHaveCount(0);
    await status.selectOption('unreleased');
    await expect(page).toHaveURL(/[?&]status=unreleased/);
    await expect(note).toHaveCount(0);
    await expect(create).toHaveCount(0);
    await status.selectOption('published');
    await expect(page).toHaveURL(/[?&]status=published/);
    await expect(create).toBeVisible();
    await page.reload();
    await expect(type).toHaveValue('feature');
    await expect(component).toHaveValue('chart');
    await expect(status).toHaveValue('published');
    await expect(create).toBeVisible();
    await expect(note.getByRole('link', { name: 'Explore Chart' })).toHaveAttribute(
        'href',
        '/components/chart',
    );
    await main.getByRole('searchbox', { name: 'Search changelog' }).fill('KEYBOARD');
    await expect(page).toHaveURL(/[?&]q=KEYBOARD/);
    await expect(note).toBeVisible();
    await expect(create).toHaveCount(0);
    await type.selectOption('fix');
    await expect(note).toHaveCount(0);
    await main.getByRole('button', { name: 'Reset filters' }).click();
    await expect(page).toHaveURL(/\/docs\/changelog$/);
    await expect(type).toHaveValue('');
    await expect(component).toHaveValue('');
    await expect(status).toHaveValue('');
});

/**
 * A keyboard user can follow a permalink and reload it in a narrow window. Other URL parameters
 * must survive.
 */
test('a direct link opens the selected changelog entry in dark mode and RTL', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 690 });
    await page.goto('/docs/changelog?from=docs');
    const main = page.getByRole('main');
    const note = main.locator('#carousel-layout');
    const link = note.getByRole('link', { name: /^Link to / });
    await expect(link).toHaveAttribute('href', /\/docs\/changelog\?from=docs#carousel-layout$/);
    await link.focus();
    await link.press('Enter');
    await expect(page).toHaveURL(/#carousel-layout$/);
    await expect(note).toBeFocused();
    await page.reload();
    await expect(note.getByRole('heading', { level: 2 })).toBeInViewport();
    await page.evaluate(() => {
        document.documentElement.dir = 'rtl';
    });
    const theme = page.getByRole('button', { name: 'Toggle theme', exact: true });
    if ((await theme.getAttribute('aria-pressed')) !== 'true') await theme.click();
    await expect(theme).toHaveAttribute('aria-pressed', 'true');
    await expect(main.getByRole('combobox', { name: 'Filter by component' })).toBeVisible();
    expect(
        await main.evaluate((element) => element.scrollWidth - element.clientWidth),
    ).toBeLessThanOrEqual(1);
    const toggle = main.getByRole('button', { name: 'On this page' });
    await toggle.click();
    const outline = main.getByRole('navigation', { name: 'On This Page' });
    await expect(outline.locator('[aria-current="location"]')).toHaveAttribute(
        'href',
        /#carousel-layout$/,
    );
    await toggle.press('Escape');
    await expect(toggle).toBeFocused();
    // English punctuation belongs at the end of the text even when the feed uses RTL.
    const punctuation = await note
        .getByRole('paragraph')
        .first()
        .evaluate((paragraph) => {
            const content = paragraph.firstChild;
            if (!(content instanceof Text)) throw new Error('Expected changelog entry text.');
            const mark = document.createRange();
            const end = content.data.trimEnd().length;
            mark.setStart(content, end - 1);
            mark.setEnd(content, end);
            const last = mark.getBoundingClientRect().x;
            mark.setStart(content, end - 2);
            mark.setEnd(content, end - 1);
            return last - mark.getBoundingClientRect().x;
        });
    expect(punctuation).toBeGreaterThan(0);
});

/**
 * Filters occupy one row on wide screens. In a narrow column each group wraps as a unit and stays
 * inside the article.
 */
test('changelog controls fit the column without overlap', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/docs/changelog');
    const controls = page.getByRole('search', { name: 'Filter changes' });
    await expect(controls.getByRole('searchbox')).toBeVisible();
    await expect(controls.getByRole('combobox')).toHaveCount(3);
    const panel = controls.locator('input, select');
    const centers = await panel.evaluateAll((elements) =>
        elements.map((item) => {
            const rect = item.getBoundingClientRect();
            return rect.y + rect.height / 2;
        }),
    );
    expect(Math.max(...centers) - Math.min(...centers)).toBeLessThanOrEqual(1);
    for (const width of [1200, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        const fits = await controls.evaluate((element) => {
            const panel = element.getBoundingClientRect();
            const rects = Array.from(element.querySelectorAll('input, select'), (item) =>
                item.getBoundingClientRect(),
            );
            return rects.every(
                (rect, index) =>
                    rect.width >= 100 &&
                    rect.left >= panel.left - 1 &&
                    rect.right <= panel.right + 1 &&
                    rects
                        .slice(index + 1)
                        .every(
                            (other) =>
                                rect.bottom <= other.top ||
                                rect.top >= other.bottom ||
                                rect.right <= other.left ||
                                rect.left >= other.right,
                        ),
            );
        });
        expect(fits, 'Panel width ' + width).toBe(true);
    }
});

/**
 * Hiding the table of contents for empty results must leave the search field under the user’s
 * finger. The long type label must fit beside the native arrow.
 */
test('the mobile feed keeps search in place and displays the full change type', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/docs/changelog');
    const main = page.getByRole('main');
    const search = main.getByRole('searchbox');
    const type = main.getByRole('combobox', { name: 'Filter by type' });
    await expect(search).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const top = await search.evaluate((input) => input.getBoundingClientRect().top);
    await type.selectOption('breaking');
    const room = await type.evaluate((select: HTMLSelectElement) => {
        const style = getComputedStyle(select);
        const canvas = document.createElement('canvas').getContext('2d');
        if (!canvas) throw new Error('Font metrics unavailable.');
        canvas.font = style.fontSize + ' ' + style.fontFamily;
        const width = canvas.measureText(select.selectedOptions[0].text).width;
        return select.clientWidth - parseFloat(style.paddingInlineStart) - width;
    });
    expect.soft(room).toBeGreaterThanOrEqual(16);
    await search.fill('missing-entry-012');
    await expect(main.getByRole('heading', { name: 'No matching changes' })).toBeVisible();
    const shifted = await search.evaluate((input) => input.getBoundingClientRect().top);
    expect(Math.abs(shifted - top)).toBeLessThanOrEqual(1);
});

/**
 * The changelog link must open the Examples section. Returning from the example must restore the
 * original filter and results.
 */
test('an example link preserves its anchor and returns to the filtered changelog', async ({
    page,
}) => {
    await page.goto('/docs/changelog?component=data-table');
    const note = page.getByRole('main').locator('#responsive-tables');
    const example = note.getByRole('link', { name: 'Filter documents' });
    await expect(example).toHaveAttribute('href', '/components/data-table#examples');
    await example.click();
    await expect(page).toHaveURL(/\/components\/data-table#examples$/);
    await expect(page.locator('#examples')).toBeInViewport();
    await page.goBack();
    await expect(page).toHaveURL(/\/docs\/changelog\?component=data-table$/);
    await expect(page.getByRole('combobox', { name: 'Filter by component' })).toHaveValue(
        'data-table',
    );
    await expect(note).toBeVisible();
});
