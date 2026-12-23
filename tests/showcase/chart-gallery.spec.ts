import { expect, test } from '@playwright/test';
import { chooseOption } from '../helpers/ui-actions';

/**
 * The full gallery loads separately from the compact preview. Switching preview modes must
 * preserve the selected day and seven-day total.
 */
test('Chart preserves the total and active point in the standalone preview', async ({ page }) => {
    await page.goto('/components/chart');
    const preview = page.locator('#preview');
    const cursor = preview.getByRole('slider', { name: 'Weekly visits' });
    await cursor.press('Home');
    await expect(preview.getByText('825 total visits', { exact: true })).toBeVisible();
    await expect(preview.getByText('Monday · 65 visits', { exact: true })).toBeVisible();
    await preview.getByRole('button', { name: 'Line', exact: true }).click();
    await expect(cursor).toHaveAttribute('aria-valuetext', 'Mon — 65');
    await cursor.press('End');
    await expect(preview.getByText('Sunday · 148 visits', { exact: true })).toBeVisible();
    await expect(preview.locator('ui-chart')).toHaveCount(1);
});

/**
 * The seven chart families share one mounted example. Visit every variant through visible
 * controls, including donut charts, without reloading the route.
 */
test('Chart opens all 70 variants in one example viewer', async ({ page }) => {
    await page.goto('/components/chart#examples');
    const gallery = page.locator('#examples');
    const families = gallery.getByRole('group', { name: 'Chart family' });
    const example = gallery.getByRole('combobox', { name: 'Chart example' });
    const chart = gallery.locator('ui-chart');
    const visited = new Set<string>();
    for (const [name, size] of [
        ['Area', 10],
        ['Bar', 10],
        ['Line', 10],
        ['Pie', 11],
        ['Radar', 14],
        ['Radial', 6],
        ['Tooltip', 9],
    ] as const) {
        await expect(families).toBeVisible();
        const group = families.getByRole('button', { name, exact: true });
        await group.click();
        await expect(group).toHaveAttribute('aria-pressed', 'true');
        await example.click();
        const list = page.locator('[role="listbox"][data-slot="select-list"]');
        const options = list.getByRole('option');
        await expect(options).toHaveCount(size);
        const labels = await options.allInnerTexts();
        await page.keyboard.press('Escape');
        await expect(list).toBeHidden();
        for (const label of labels) {
            await chooseOption(page, example, label.trim());
            const display = gallery.locator('[data-chart-example]');
            const id = await display.getAttribute('data-chart-example');
            if (!id) throw new Error('A chart example must have an ID.');
            expect(id.startsWith('chart-' + name.toLowerCase() + '-')).toBe(true);
            await expect(chart).toHaveCount(1);
            await expect(chart.getByRole('img')).toBeVisible();
            visited.add(id);
        }
    }
    expect(visited.size).toBe(70);
    await expect(page.locator('#preview ui-chart')).toHaveCount(1);
});

/**
 * The cursor stays hidden until keyboard focus and must not widen the page. Check both a narrow
 * card and the expanded article with two charts.
 */
test('Chart avoids horizontal page scrolling in both themes and directions', async ({ page }) => {
    await page.goto('/components/chart');
    await expect(page.locator('#examples ui-chart')).toBeVisible();
    const theme = page.getByRole('button', { name: 'Toggle theme', exact: true });
    for (const mode of ['light', 'dark']) {
        if ((await theme.getAttribute('aria-pressed')) !== String(mode === 'dark')) {
            await theme.click();
        }
        for (const width of [320, 768, 1440]) {
            await page.setViewportSize({ width, height: 840 });
            for (const dir of ['ltr', 'rtl']) {
                await page
                    .locator('html')
                    .evaluate((html, value) => html.setAttribute('dir', value), dir);
                const overflow = await page
                    .locator('html')
                    .evaluate((html) => html.scrollWidth - html.clientWidth);
                expect(overflow, [mode, width, dir].join(' ')).toBe(0);
            }
        }
    }
});

/**
 * Changing the range updates the area chart’s data. For bars and lines, the selected device
 * determines both the table rows and the total above them.
 */
test('Chart derives the date range and selected series totals from the underlying rows', async ({
    page,
}) => {
    await page.goto('/components/chart#examples');
    const gallery = page.locator('#examples');
    const range = gallery.getByRole('combobox', { name: 'Date range' });
    await expect(range).toBeVisible();
    const tableButton = gallery.getByRole('button', { name: 'Data table' });
    await tableButton.click();
    const rows = gallery.locator('tbody tr');
    for (const days of [90, 30, 7]) {
        await chooseOption(page, range, 'Last ' + days + ' days');
        await expect(rows).toHaveCount(days);
        await expect(rows.last()).toContainText('Jun 30');
    }
    await tableButton.click();
    for (const family of ['Line', 'Bar']) {
        await gallery.getByRole('button', { name: family, exact: true }).click();
        await tableButton.click();
        await expect(rows).toHaveCount(90);
        for (const device of ['Desktop', 'Mobile']) {
            const series = gallery.getByRole('button', { name: new RegExp('^' + device) });
            await series.click();
            await expect(series).toHaveAttribute('aria-pressed', 'true');
            const values = await gallery.locator('tbody td').allTextContents();
            const total = values.reduce((sum, value) => sum + Number(value), 0);
            expect(total).toBeGreaterThan(0);
            await expect(series).toContainText(total.toLocaleString('en-US'));
        }
        await tableButton.click();
    }
});

/**
 * The month list and keyboard cursor control the same active sector. The energy tooltip must show
 * units and the total without requiring a mouse.
 */
test('Chart synchronizes month selection, keyboard navigation, and detailed tooltip content', async ({
    page,
}) => {
    await page.goto('/components/chart#examples');
    const gallery = page.locator('#examples');
    const picker = gallery.getByRole('combobox', { name: 'Chart example' });
    await gallery.getByRole('button', { name: 'Pie', exact: true }).click();
    await chooseOption(page, picker, 'Interactive');
    const month = gallery.getByRole('combobox', { name: 'Active month' });
    await expect(month).toBeVisible();
    await chooseOption(page, month, 'March');
    const cursor = gallery.getByRole('slider');
    await expect(cursor).toHaveAttribute('aria-valuetext', 'March — 237');
    await chooseOption(page, month, 'February');
    await expect(cursor).toHaveAttribute('aria-valuetext', 'February — 305');
    await cursor.press('Home');
    await expect(month).toHaveText('January');
    await gallery.getByRole('button', { name: 'Tooltip', exact: true }).click();
    await chooseOption(page, picker, 'Advanced');
    const tooltip = gallery.getByRole('tooltip');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText('Total');
    await expect(tooltip).toContainText('800 kcal');
});

/**
 * The palette applies only to the active example and persists across navigation. Check the
 * rendered SVG colors, including a return to the original palette.
 */
test('Chart switches palettes locally and wraps around the example list', async ({ page }) => {
    await page.goto('/components/chart#examples');
    const gallery = page.locator('#examples');
    const palette = gallery.getByRole('group', { name: 'Chart palette' });
    await expect(palette).toBeVisible();
    const neutral = palette.getByRole('button', { name: 'Neutral', exact: true });
    await expect(neutral).toHaveAttribute('aria-pressed', 'true');
    const curve = gallery.locator('[data-slot="chart-line"]').first();
    const preview = page.locator('#preview [data-slot="chart-line"]').first();
    const original = await curve.evaluate((node) => getComputedStyle(node).stroke);
    const originalPreview = await preview.evaluate((node) => getComputedStyle(node).stroke);
    const blue = palette.getByRole('button', { name: 'Blue', exact: true });
    await blue.click();
    await expect(blue).toHaveAttribute('aria-pressed', 'true');
    await expect(curve).not.toHaveCSS('stroke', original);
    await expect(preview).toHaveCSS('stroke', originalPreview);
    const previous = gallery.getByRole('button', { name: 'Previous example', exact: true });
    const next = gallery.getByRole('button', { name: 'Next example', exact: true });
    await previous.click();
    const picker = gallery.getByRole('combobox', { name: 'Chart example' });
    await expect(picker).toHaveText('Axes');
    await expect(gallery.locator('[data-chart-example]')).toHaveAttribute(
        'data-chart-example',
        'chart-area-axes',
    );
    await next.click();
    await expect(picker).toHaveText('Interactive');
    await expect(gallery.locator('[data-chart-example]')).toHaveAttribute(
        'data-chart-example',
        'chart-area-interactive',
    );
    await expect(blue).toHaveAttribute('aria-pressed', 'true');
    await neutral.click();
    await expect(curve).toHaveCSS('stroke', original);
});

/**
 * The tutorial layers are independent. Turning off the axis, grid, and tooltip must preserve both
 * bar series and a readable legend.
 */
test('Chart builds a bar chart one layer at a time', async ({ page }) => {
    await page.goto('/components/chart#examples');
    const gallery = page.locator('#examples');
    await gallery.getByRole('button', { name: 'Bar', exact: true }).click();
    await chooseOption(page, gallery.getByRole('combobox', { name: 'Chart example' }), 'Multiple');
    const layers = gallery.getByRole('group', { name: 'Chart layers' });
    await expect(layers).toBeVisible();
    await expect(gallery.locator('[data-slot="chart-grid"]')).toBeVisible();
    await layers.getByRole('button', { name: 'Grid' }).click();
    await expect(gallery.locator('[data-slot="chart-grid"]')).toHaveCount(0);
    await layers.getByRole('button', { name: 'Axis' }).click();
    await expect(gallery.locator('[data-slot="chart-category"]')).toHaveCount(0);
    const cursor = gallery.getByRole('slider');
    await cursor.press('Home');
    await expect(gallery.getByRole('tooltip')).toBeVisible();
    await layers.getByRole('button', { name: 'Tooltip' }).click();
    await cursor.press('End');
    await expect(gallery.getByRole('tooltip')).toHaveCount(0);
    await layers.getByRole('button', { name: 'Legend' }).click();
    await expect(gallery.locator('[data-slot="chart-legend"] li')).toHaveCount(2);
    await expect(gallery.locator('[data-slot="chart-bars"]')).toHaveCount(2);
});

/**
 * Each example owns its data table. An open table follows the current filter. The next chart
 * starts compact and reports the correct row count.
 */
test('Chart opens the current variant’s table and reports its row count', async ({ page }) => {
    await page.goto('/components/chart#examples');
    const gallery = page.locator('#examples');
    const toggle = gallery.getByRole('button', { name: 'Data table', exact: true });
    await expect(toggle).toHaveAccessibleDescription('90 rows');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(gallery.getByText('90 rows', { exact: true })).toBeVisible();
    await chooseOption(page, gallery.getByRole('combobox', { name: 'Date range' }), 'Last 7 days');
    await expect(gallery.getByText('7 rows', { exact: true })).toBeVisible();
    await expect(toggle).toHaveAccessibleDescription('7 rows');
    await expect(gallery.locator('tbody tr')).toHaveCount(7);
    await gallery.getByRole('button', { name: 'Next example' }).click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(gallery.getByRole('table')).toHaveCount(0);
    await expect(gallery.getByText('6 rows', { exact: true })).toBeVisible();
    await expect(toggle).toHaveAccessibleDescription('6 rows');
});
