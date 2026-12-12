import { expect, test } from '@playwright/test';

/**
 * The samples open the same button editor. Check that the editor receives focus and the copied
 * code reflects the selected variant.
 */
test('the gallery opens the selected button in the editor without losing the draft', async ({ page }) => {
    await page.goto('/');
    const sampler = page.getByRole('article', { name: 'Component samples' });
    await expect(sampler).toBeVisible();
    const message = sampler.getByRole('textbox', { name: 'Message' });
    await message.fill('Keep this draft');
    await sampler.getByRole('link', { name: 'Outline', exact: true }).press('Enter');
    const editor = page.getByRole('region', { name: 'Documentation' });
    await expect(editor).toBeFocused();
    await expect(editor.getByRole('combobox', { name: 'Variant' })).toHaveText('Outline');
    await expect(editor.getByRole('tabpanel')).toContainText('variant="outline"');
    await expect(message).toHaveValue('Keep this draft');
});

/**
 * Canceling closes the confirmation without losing entered text. Resetting this form must leave
 * the cards to the right and below untouched.
 */
test('Alert Dialog resets only its own form after confirmation', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto('/');
    const sampler = page.getByRole('article', { name: 'Component samples' });
    await expect(sampler).toBeVisible();
    const name = sampler.getByRole('textbox', { name: 'Name' });
    const message = sampler.getByRole('textbox', { name: 'Message' });
    const trigger = sampler.getByRole('button', { name: 'Alert Dialog' });
    const dialog = page.getByRole('alertdialog', { name: 'Reset this example?' });
    const email = page.getByRole('form', { name: 'Welcome back' }).getByLabel('Email address');
    await email.fill('sample@example.org');
    await name.fill('Anna');
    await message.fill('Draft');
    await trigger.click();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(trigger).toBeFocused();
    await expect(message).toHaveValue('Draft');
    await trigger.click();
    await dialog.getByRole('button', { name: 'Reset' }).click();
    await expect(name).toHaveValue('');
    await expect(message).toHaveValue('');
    await expect(email).toHaveValue('sample@example.org');
    await expect(trigger).toBeFocused();
});

/**
 * On wide screens, one heading introduces three independent examples. On phones, the examples
 * should remain wide enough to use without zooming.
 */
test('the home page arranges three live examples in responsive columns', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1024 });
    await page.goto('/');
    const intro = page.getByRole('heading', { level: 1 });
    await expect(intro).toHaveText('Angular components. Yours to shape.');
    await expect(page.getByRole('link', { name: 'Chart, Data Table and Sidebar' })).toBeVisible();
    const cards = page.locator(
        'iex-home-sampler article, iex-home-activity article, iex-home-team article',
    );
    await expect(cards).toHaveCount(3);
    for (const width of [1440, 1024, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => document.fonts.ready);
        const bounds = await cards.evaluateAll(
            /** Returns the dimensions of each card’s interactive area in CSS pixels. */
            (items) =>
                items.map((item) => {
                    const { width, left, right, top, bottom } = item.getBoundingClientRect();
                    return { width, left, right, top, bottom };
                }),
        );
        const [left, middle, right] = bounds;
        for (const item of bounds) {
            expect(item.width).toBeGreaterThanOrEqual(284);
            expect(item.left).toBeGreaterThanOrEqual(0);
            expect(item.right).toBeLessThanOrEqual(width);
        }
        if (width >= 1024) {
            expect(left.top).toEqual(middle.top);
            expect(middle.top).toEqual(right.top);
            expect(middle.left).toBeGreaterThan(left.right);
            expect(right.left).toBeGreaterThan(middle.right);
            expect(left.width).toBeCloseTo(right.width, 0);
            expect(left.top).toBeLessThan(485);
        } else if (width < 640) {
            expect(middle.top).toBeGreaterThan(left.bottom);
            expect(right.top).toBeGreaterThan(middle.bottom);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
});

/**
 * Checks deferred loading as the user reads. The heading and section link appear immediately.
 * Scrolling mounts each costly example once and preserves neighboring forms.
 */
test('the mobile gallery loads the calendar and additional fields on scroll', async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const sampler = page.getByRole('article', { name: 'Component samples' });
    const message = sampler.getByRole('textbox', { name: 'Message' });
    await message.fill('My draft');
    const calendar = page.locator('main ui-calendar');
    const seats = page.getByRole('spinbutton', { name: 'Seats' });
    await expect(calendar).toHaveCount(0);
    await expect(seats).toHaveCount(0);
    await page.getByRole('heading', { name: 'Calendar', exact: true }).scrollIntoViewIfNeeded();
    await expect(calendar).toBeVisible();
    await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    await expect(seats).toHaveValue('12');
    await seats.fill('16');
    await sampler.scrollIntoViewIfNeeded();
    await expect(message).toHaveValue('My draft');
    await expect(seats).toHaveValue('16');
    await expect(calendar).toHaveCount(1);
});

/**
 * Measure the day table itself. Its wrapper can fill the column while the calendar grid sits
 * against an edge.
 */
test('the calendar stays centered in its card on phones, tablets, and desktops', async ({ page }) => {
    await page.goto('/');
    const heading = page.getByRole('heading', { name: 'Calendar', exact: true });
    await heading.scrollIntoViewIfNeeded();
    const card = page.getByRole('article').filter({ has: heading });
    const calendar = card.getByRole('grid');
    await expect(calendar).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1280, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 840 });
        const container = await card.boundingBox();
        const grid = await calendar.boundingBox();
        if (!container || !grid) {
            throw new Error('Calendar not visible after resizing.');
        }
        const left = grid.x - container.x;
        const right = container.x + container.width - grid.x - grid.width;
        expect(left).toBeGreaterThan(0);
        expect(Math.abs(left - right)).toBeLessThan(2);
    }
});

/**
 * On phones, Tab moves from button samples to the chart and then to the team. Focus must visit the
 * intervening cards in order.
 */
test('Tab follows the visual card order in the mobile gallery', async ({
    page,
    browserName,
}) => {
    const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const links = page.getByRole('button', { name: 'More button group links' });
    await links.press(tab);
    await expect(page.getByRole('slider', { name: 'Activity by day' })).toBeFocused();
    await page.getByRole('link', { name: 'View chart' }).press(tab);
    await expect(page.getByRole('button', { name: 'Invite', exact: true })).toBeFocused();
});

/**
 * On a direct jump to the editor, WebKit may start loading examples between mouse press and
 * release. The tabs must keep their document positions regardless of scroll anchoring support.
 */
test('loading examples leaves the editor tabs in place', async ({ page }) => {
    for (const width of [320, 390, 768, 1280, 1536]) {
        await page.setViewportSize({ width, height: 740 });
        await page.goto('/');
        const editor = page.getByRole('region', { name: 'Documentation' });
        const tab = editor.getByRole('tab', { name: 'TypeScript' });
        const seats = page.getByRole('spinbutton', { name: 'Seats' });
        await expect(tab).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expect(seats).toHaveCount(0);
        /**
         * Measures position from the start of the document, excluding local scrolling and browser
         * adjustments to the window.
         */
        const tabPosition = (): Promise<number> =>
            tab.evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
        const start = await tabPosition();
        await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
        await expect(seats).toBeVisible();
        expect(Math.abs((await tabPosition()) - start), 'Viewport width: ' + width).toBeLessThan(1);
    }
});

/**
 * A direct jump to Code should leave the tab under the pointer. In WebKit a temporary drop in page
 * height can clamp scrolling even if the editor eventually returns to the same document position.
 */
test('the mobile editor tab stays in view after the cards load', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 750 });
    await page.goto('/');
    const editor = page.getByRole('region', { name: 'Documentation' });
    const tab = editor.getByRole('tab', { name: 'TypeScript' });
    const seats = page.getByRole('spinbutton', { name: 'Seats' });
    await expect(tab).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(seats).toHaveCount(0);
    await tab.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    await expect(seats).toBeVisible();
    await expect(tab).toBeInViewport({ ratio: 1 });
    const before = await tab.evaluate((element) => element.getBoundingClientRect().top);
    await tab.click();
    await expect(editor.getByRole('region', { name: 'Button TypeScript' })).toBeVisible();
    expect((await tab.boundingBox())?.y).toBeCloseTo(before, 0);
});

/**
 * Labels retain the normal UI type scale on wide screens. Smaller link or button text must not
 * shrink the hit target.
 */
test('the wide showcase keeps the header and cards at the standard UI scale', async ({ page }) => {
    await page.goto('/');
    const hero = page.locator('.home-hero');
    await expect(hero.getByRole('heading')).toBeVisible();
    for (const width of [1920, 1440, 1280, 1024]) {
        await page.setViewportSize({ width, height: 960 });
        const checks = [
            ['.site-nav a', 15, 36],
            ['.site-search', 14, 36],
            ['.header-start', 15, 36],
            ['.hero-actions a', 16, 42],
            ['.home-hero h1', 48, 0],
            ['.home-hero p', 18, 0],
            ['.gallery-title', 20, 0],
            ['.gallery-subtitle', 15, 0],
        ] as const;
        for (const [selector, maximum, minimumHeight] of checks) {
            const visible = page.locator(selector).filter({ visible: true });
            await expect(visible.first()).toBeVisible();
            const sizes = await visible.evaluateAll((elements) =>
                elements.map((element) => ({
                    size: Number.parseFloat(getComputedStyle(element).fontSize),
                    height: element.getBoundingClientRect().height,
                })),
            );
            for (const { size, height } of sizes) {
                expect(size, selector).toBeLessThanOrEqual(maximum);
                expect(height, selector).toBeGreaterThanOrEqual(minimumHeight);
            }
        }
        await expect(page.locator('html')).toHaveJSProperty('scrollWidth', width);
    }
});
