import { expect, test } from '@playwright/test';

/**
 * The short All label needs a full-size hit target. After resizing, users must be able to open the
 * component index and navigate into it by keyboard.
 */
test('Examples keeps links accessible on narrow screens and expands the index', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto('/examples');
    const main = page.getByRole('main');
    const categories = main.getByRole('navigation', { name: 'Example categories' });
    const links = categories.getByRole('link');
    await expect(links).toHaveCount(5);
    for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 760 });
        const targets = await links.evaluateAll(
            /**
             * Measures links after fonts load and the page reflows.
             *
             * @param anchors Section links in order.
             * @returns Hit target dimensions and positions in CSS pixels.
             */
            async (anchors) => {
                await document.fonts.ready;
                await new Promise(requestAnimationFrame);
                const bounds = [];
                for (const anchor of anchors) {
                    const { width, height, top, left, right } = anchor.getBoundingClientRect();
                    bounds.push({ width, height, top, left, right });
                }
                return bounds;
            },
        );
        for (const target of targets) {
            expect(target.width).toBeGreaterThanOrEqual(24);
            expect(target.height).toBeGreaterThanOrEqual(32);
            expect(target.top).toBe(targets[0].top);
            expect(target.left).toBeGreaterThanOrEqual(0);
            expect(target.right).toBeLessThanOrEqual(width);
        }
    }
    const directory = main.locator('summary').filter({ hasText: /Browse all \d+ components/ });
    await directory.press('Enter');
    const component = main.getByRole('link', { name: 'File Picker', exact: true });
    await expect(component).toBeVisible();
    await component.press('Enter');
    await expect(page).toHaveURL(/\/components\/file-picker$/);
});

/**
 * The file picker needs enough width on a phone. The example must accept a local file and let
 * keyboard users open the related guide.
 */
test('Forms leaves room for the live example and links it to the docs', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/forms');
    const picker = page.locator('iex-example-slot[name="file-picker"]');
    const dropzone = picker.locator('[data-slot="file-picker"]');
    await expect(dropzone).toBeVisible();
    const bounds = await dropzone.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(252);
    await picker.locator('input[type=file]').setInputFiles({
        name: 'draft.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('Example'),
    });
    await expect(picker.getByRole('list', { name: 'Selected files' })).toContainText('draft.txt');
    await picker.getByRole('button', { name: 'Remove draft.txt' }).click();
    await expect(picker.getByRole('list', { name: 'Selected files' })).toHaveCount(0);
    await expect(picker.getByRole('status')).toHaveText('Removed draft.txt. 0 selected.');
    await picker.getByRole('link', { name: 'Open File Picker documentation' }).press('Enter');
    await expect(page).toHaveURL(/\/components\/file-picker$/);
});

/**
 * Adjacent card labels may have different heights. Interactive areas must start at the same
 * height, and the dialog must restore focus on close.
 */
test('Overlays aligns paired examples and keeps the dialog interactive', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 840 });
    await page.goto('/overlays');
    const responsive = page.locator('iex-example-slot[name="responsive-overlay"]');
    const dialogSlot = page.locator('iex-example-slot[name="dialog"]');
    const open = dialogSlot.getByRole('button', { name: 'Open dialog', exact: true });
    await expect(open).toBeVisible();
    await expect(responsive.locator('.example-card__stage')).toBeVisible();
    const first = await responsive.locator('.example-card__stage').boundingBox();
    const second = await dialogSlot.locator('.example-card__stage').boundingBox();
    if (!first || !second) {
        throw new Error('Could not measure both example areas.');
    }
    expect(first.y).toBeCloseTo(second.y, 0);
    expect(first.height).toBeCloseTo(second.height, 0);
    expect(first.x + first.width).toBeLessThan(second.x);
    const trigger = await open.boundingBox();
    if (!trigger) {
        throw new Error('Could not measure the dialog trigger.');
    }
    expect(trigger.width).toBeLessThan(second.width / 2);
    expect(trigger.x + trigger.width / 2).toBeCloseTo(second.x + second.width / 2, 0);
    await open.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Direction settings' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
});

/**
 * Near the top of the viewport the neighboring Carousel loads after navigation to Scroll Area. Its
 * final height exceeds the placeholder height.
 */
test('Data Display preserves the anchor when the preceding carousel loads', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto('/data-display#scroll-area-examples');
    const target = page.locator('#scroll-area-examples');
    await expect(target).toBeAttached();
    await expect(page.locator('iex-carousel-detailed-examples')).toBeAttached();
    await expect(target.getByRole('heading', { name: 'Scroll Area', exact: true })).toBeInViewport({
        ratio: 1,
    });
    await expect(page.locator('[data-example-pending="data-table"]')).toBeAttached();
});

/**
 * Keep the web font pending until the neighboring examples have rendered. A late font
 * can change line breaks above the fragment even when every placeholder is gone.
 */
test('the linked heading stays below the header when the web font arrives late', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 840 });
    let releaseFont: (() => void) | undefined;
    const font = new Promise<void>((resolve) => {
        releaseFont = resolve;
    });
    await page.route('**/*.woff2', async (route) => {
        await font;
        await route.continue();
    });
    const target = page.locator('#scroll-area-examples');
    try {
        await page.goto('/data-display#scroll-area-examples', { waitUntil: 'domcontentloaded' });
        await expect(target).toBeAttached();
        await expect(page.locator('iex-carousel-detailed-examples')).toBeAttached();
        await expect(
            page.locator('iex-example-slot[name="bubble"] [data-example-pending]'),
        ).toHaveCount(0);
    } finally {
        releaseFont?.();
    }
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
    });
    await expect
        .poll(() =>
            target.evaluate((node) => {
                const header = document.querySelector('.site-header');
                if (!header) throw new Error('The site header is missing.');
                return Math.abs(
                    node.getBoundingClientRect().top - header.getBoundingClientRect().height - 24,
                );
            }),
        )
        .toBeLessThanOrEqual(2);
});
