import { expect, test } from '@playwright/test';

/**
 * The progress count follows keyboard input and both bulk actions. Notifications must leave the
 * task list unchanged.
 */
test('progress tracks individual tasks, bulk completion, and reset', async ({ page }) => {
    await page.goto('/create');
    const samples = page.locator('iex-create-samples');
    const checklist = samples.getByRole('article').filter({ hasText: 'Launch checklist' });
    await expect(checklist.getByText('2 of 4 complete')).toBeVisible();
    await expect(checklist.getByText('50%', { exact: true })).toBeVisible();
    await checklist.getByRole('checkbox', { name: 'Review content' }).press('Space');
    await expect(checklist.getByText('75%', { exact: true })).toBeVisible();
    await checklist.getByRole('button', { name: 'Complete all' }).click();
    await expect(checklist.getByText('100%', { exact: true })).toBeVisible();
    await samples.getByRole('button', { name: 'Mute all' }).click();
    await expect(samples.getByRole('switch', { checked: false })).toHaveCount(4);
    await samples.getByRole('button', { name: 'Enable all' }).click();
    await expect(samples.getByRole('switch', { checked: true })).toHaveCount(4);
    await checklist.getByRole('button', { name: 'Reset checklist' }).click();
    await expect(checklist.getByText('0%', { exact: true })).toBeVisible();
});

/**
 * In a three-column grid, the main metrics span two columns. Compare their width with the grid to
 * account for the actual sidebar width.
 */
test('the chart, checklist, and notifications fill the canvas width', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 1080 });
    await page.goto('/create');
    const board = page.locator('iex-workspace-samples');
    await expect(board.locator('ui-calendar')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const cards = await board.getByRole('article').evaluateAll((cards) =>
        cards.map((card) => {
            const { top, bottom, width, height } = card.getBoundingClientRect();
            return { top, bottom, width, height };
        }),
    );
    const [analytics, checklist, team, files, calendar] = cards;
    const notifications = cards.at(-1);
    if (!notifications) throw new Error('The notifications card did not render.');
    expect(analytics.width).toBeGreaterThan(2 * checklist.width);
    expect(analytics.height).toBeLessThan(0.58 * analytics.width);
    expect(analytics.top).toBeCloseTo(checklist.top, 0);
    expect(analytics.bottom).toBeCloseTo(checklist.bottom, 0);
    expect(team.top).toBeCloseTo(files.top, 0);
    expect(calendar.top).toBeCloseTo(files.top, 0);
    expect(notifications.top).toBeGreaterThan(calendar.bottom);
    expect(notifications.width).toBeCloseTo(
        await board.evaluate((el) => el.getBoundingClientRect().width),
        0,
    );
    const chart = board.locator('ui-chart');
    // Hit-test the axis with a real pointer. WebKit does not always dispatch hover directly to SVG
    // text.
    const point = await chart
        .getByRole('img')
        .getByText('Tue', { exact: true })
        .evaluate((label) => {
            const box = label.getBoundingClientRect();
            return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        });
    await page.mouse.move(point.x, point.y);
    await expect(chart.getByRole('slider')).toHaveAttribute('aria-valuetext', /^Tue/);
    await chart.getByRole('slider').press('ArrowRight');
    await expect(chart.getByRole('slider')).toHaveAttribute('aria-valuetext', /^Wed/);
});

/**
 * The top tick comes from the current data maximum. Both charts must display it even in a narrow
 * RTL layout.
 */
test('both axes reflect the selected period on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    for (const sample of ['preview-02', 'preview']) {
        await page.goto('/create?mode=dark&dir=rtl&sample=' + sample);
        const samples = page.locator('iex-create-samples');
        const chart = samples.locator('ui-chart');
        await expect(chart.getByText('Mon', { exact: true })).toBeVisible();
        await expect(chart.getByText('2250', { exact: true })).toBeVisible();
        await samples.getByRole('button', { name: 'Last 4 weeks' }).click();
        await expect(chart.getByText('Week 1', { exact: true })).toBeVisible();
        await expect(chart.getByText('13390', { exact: true })).toBeVisible();
        await expect(samples.getByText('48,936', { exact: true })).toBeVisible();
        expect(await samples.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
            1,
        );
    }
});

/**
 * Mirrored SVG labels must stay within the chart, and long monospace names must fit their cards.
 */
test('RTL dashboard labels stay visible after resizing', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/create?dir=rtl&font=geist-mono&mode=dark');
    const samples = page.locator('iex-create-samples');
    const chart = samples.locator('ui-chart');
    await expect(chart.getByRole('img').getByText('Sun', { exact: true })).toBeAttached();
    const clipped = await chart.evaluate((root) => {
        const { top, bottom } = root.getBoundingClientRect();
        return [...root.querySelectorAll('svg text')]
            .filter((label) => {
                const box = label.getBoundingClientRect();
                return box.top < top - 1 || box.bottom > bottom + 1;
            })
            .map((label) => label.textContent);
    });
    expect.soft(clipped).toEqual([]);
    await page.setViewportSize({ width: 320, height: 740 });
    await page.evaluate(() => document.fonts.ready);
    const overflow = await samples
        .getByRole('article')
        .evaluateAll((cards) =>
            cards
                .filter((card) => card.scrollWidth > card.clientWidth + 1)
                .map((card) => card.querySelector('h3')?.textContent),
        );
    expect(overflow).toEqual([]);
});

/**
 * In the wide layout, the chart spans two columns. Tasks and the team occupy the other two. The
 * remaining cards fill the grid at every width.
 */
test('Dashboard fills four columns and collapses to one without clipping', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/create');
    const board = page.locator('iex-workspace-samples');
    await expect(board.locator('ui-calendar')).toBeVisible();
    const cards = board.getByRole('article');
    const team = cards.filter({ has: page.getByRole('heading', { name: 'Team members' }) });
    const tasks = cards.filter({ hasText: 'Launch checklist' });
    const activity = cards.filter({ hasText: 'Recent activity' });
    const calendar = cards.filter({ has: page.locator('ui-calendar') });
    const meeting = cards.filter({ hasText: 'Meeting time' });
    expect((await team.boundingBox())?.y).toBe((await tasks.boundingBox())?.y);
    await expect(cards).toHaveCount(12);
    await expect(activity).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const wrapped = await team.getByText('Emma Wilson', { exact: true }).evaluate((el) => {
        const text = document.createRange();
        text.selectNodeContents(el);
        return text.getClientRects().length > 1;
    });
    expect(wrapped).toBe(false);
    expect((await meeting.boundingBox())?.y).toBe((await calendar.boundingBox())?.y);
    for (const width of [1920, 1440, 1366, 1024, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 820 });
        await page.evaluate(() => document.fonts.ready);
        const overflow = await cards.evaluateAll((elements) =>
            elements
                .filter((card) => card.scrollWidth > card.clientWidth + 1)
                .map((card) => card.querySelector('h3')?.textContent),
        );
        expect(overflow, String(width)).toEqual([]);
    }
    const layout = await board.boundingBox();
    expect((await team.boundingBox())?.width).toBe(layout?.width);
});

/**
 * Buttons and labels use the same theme. Changing it must preserve the entered text and selected
 * style.
 */
test('Styles previews button variants with an editable label', async ({ page }) => {
    await page.goto('/create?sample=preview');
    const samples = page.locator('iex-style-samples');
    const buttons = samples.getByRole('group', { name: 'Button variants' });
    const field = samples.getByRole('textbox', { name: 'Badge text' });
    const badge = samples.locator('ui-badge');
    await expect(buttons).toBeVisible();
    await field.fill('In review');
    await expect(badge).toHaveText('In review');
    await buttons.getByRole('button', { name: 'Outline', exact: true }).click();
    await expect(badge).toHaveAttribute('data-variant', 'outline');
    await page.getByRole('button', { name: 'Dark preview' }).click();
    await expect(badge).toHaveText('In review');
    await expect(buttons.getByRole('button', { name: 'Outline' })).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    await field.fill(' ');
    await expect(badge).toHaveText('Preview');
});

/**
 * In a four-column grid, long monospace text must stay readable and the last rating star must stay
 * clear of the padding.
 */
test('narrow cards show the member role and the entire rating scale', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/create?font=geist-mono&dir=rtl');
    const role = page.getByRole('combobox', { name: 'Role for Liam Brooks' });
    const editor = role.getByText('Editor', { exact: true });
    await expect(editor).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect.soft(await editor.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await page.getByRole('button', { name: 'Styles', exact: true }).click();
    const rating = page.locator('iex-style-samples ui-rating');
    await expect(rating).toBeVisible();
    expect(await rating.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});
