import { expect, test, type Locator } from '@playwright/test';

test.use({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });

/**
 * Check the rendered paths, since an unresolved SVG reference still reserves layout space.
 *
 * @param host The example's brand slot, excluding the documentation header.
 * @param artwork The full name or the compact mark expected at the current width.
 */
async function expectArtwork(host: Locator, artwork: 'wordmark' | 'mark'): Promise<void> {
    const graphic = host.locator('svg:visible');
    const reference = artwork === 'wordmark' ? 'brand/logo.svg#iex-ui' : 'brand/icon.svg#iex-mark';
    await expect(graphic).toHaveCount(1);
    await expect(graphic.locator('use')).toHaveAttribute('href', reference);
    await expect
        .poll(
            /**
             * Wait for the browser to resolve the local SVG fragment.
             */
            async (): Promise<boolean> =>
                graphic.evaluate(
                    /**
                     * Reject empty artwork and artwork wider than the available slot.
                     */
                    (element: Element): boolean => {
                        if (!(element instanceof SVGSVGElement)) return false;
                        const bounds = element.getBBox();
                        const slot = element.parentElement;
                        if (!slot || bounds.width <= 0 || bounds.height <= 0) return false;
                        return (
                            element.getBoundingClientRect().width <=
                            slot.getBoundingClientRect().width + 1
                        );
                    },
                ),
        )
        .toBe(true);
}

/**
 * The mobile panel reuses the expanded header even after the desktop rail was collapsed.
 */
test('Sidebar uses the iEX UI wordmark, compact mark and mobile wordmark', async ({ page }) => {
    await page.goto('/components/sidebar');
    const demo = page.locator('iex-sidebar-detailed-examples');
    const trigger = demo.locator('[uiSidebarTrigger]');
    const header = demo.locator('[uiSidebarHeader]');
    await expect(header.getByRole('img', { name: 'iEX UI', exact: true })).toBeVisible();
    await expectArtwork(header, 'wordmark');
    await trigger.click();
    await expectArtwork(header, 'mark');
    await page.getByRole('button', { name: 'Compact preview' }).click();
    await trigger.click();
    const sheet = page.getByRole('dialog', { name: 'Workspace sections' });
    await expectArtwork(sheet.locator('[uiSidebarHeader]'), 'wordmark');
});

/**
 * Changing the available inline space must keep the home link named and operable.
 */
test('Toolbar keeps its iEX UI home link in both header sizes', async ({ page }) => {
    await page.goto('/components/toolbar');
    const demo = page.locator('iex-toolbar-detailed-examples');
    const home = demo.getByRole('link', { name: 'iEX UI home' });
    await expectArtwork(home, 'wordmark');
    await page.setViewportSize({ width: 320, height: 760 });
    await expectArtwork(home, 'mark');
    await home.press('Enter');
    await expect(page).toHaveURL('/');
});

/**
 * A custom name can be previewed without supplying a third-party logo or losing the default.
 */
test('the custom brand starts with iEX UI artwork and restores it after clearing the name', async ({
    page,
}) => {
    await page.goto('/design-showcase');
    const workspace = page.getByRole('region', { name: 'Workspace preview' });
    const custom = page.getByRole('button', { name: 'Custom', exact: true });
    await expect(custom).toBeVisible();
    await custom.click();
    const company = page.getByLabel('Company name');
    await expect(company).toHaveValue('iEX UI');
    const identity = workspace.locator('.identity');
    const wordmark = identity.getByRole('img', { name: 'iEX UI', exact: true });
    await expect(wordmark).toHaveAttribute('src', 'brand/logo.svg');
    await expect
        .poll(
            /**
             * A broken image may still have a layout box and a completed request.
             */
            (): Promise<number> =>
                wordmark.evaluate(
                    /**
                     * Only a decoded logo has an intrinsic width.
                     */
                    (image: Element): number =>
                        image instanceof HTMLImageElement ? image.naturalWidth : 0,
                ),
        )
        .toBeGreaterThan(0);
    await company.fill('Local preview');
    await expect(identity).toHaveText('Local preview');
    await expectArtwork(identity, 'mark');
    await company.fill('  ');
    await expect(wordmark).toHaveAttribute('src', 'brand/logo.svg');
    await expect(wordmark).toBeVisible();
});

/**
 * Check the painted image against its surface. An embedded SVG can follow the system
 * palette even when the surrounding page reports the correct color scheme.
 *
 * @param image A monochrome brand image in the workspace or the full-screen viewer.
 */
async function expectDistinctArtwork(image: Locator): Promise<void> {
    await expect(image).toBeVisible();
    await image.evaluate(
        /**
         * Wait for the active slide to decode before capturing its pixels.
         */
        async (element: Element): Promise<void> => {
            if (!(element instanceof HTMLImageElement)) throw new Error('Expected a brand image.');
            await element.decode();
        },
    );
    const screenshot = await image.screenshot({ animations: 'disabled' });
    const coverage = await image.page().evaluate(
        /**
         * Both colors are neutral. Count solid light and dark pixels in one channel,
         * ignoring antialiasing and any fractional border at the edge of the clip.
         */
        async (source: string): Promise<number> => {
            const picture = new Image();
            picture.src = source;
            await picture.decode();
            const canvas = document.createElement('canvas');
            canvas.width = picture.width;
            canvas.height = picture.height;
            const context = canvas.getContext('2d');
            if (!context) throw new Error('Cannot read the brand preview.');
            context.drawImage(picture, 0, 0);
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
            let light = 0;
            let dark = 0;
            for (let index = 0; index < pixels.length; index += 4) {
                if (pixels[index] > 205) light++;
                if (pixels[index] < 45) dark++;
            }
            return Math.min(light, dark) / (canvas.width * canvas.height);
        },
        'data:image/png;base64,' + screenshot.toString('base64'),
    );
    // Even the thin strokes of the compact mark cover more than 1% of the viewer.
    expect.soft(coverage, (await image.getAttribute('alt')) ?? 'Brand image').toBeGreaterThan(0.01);
}

for (const system of ['light', 'dark'] as const) {
    const theme = system === 'light' ? 'dark' : 'light';

    /**
     * The viewer lives in a portal, so check it separately from the inline workspace.
     */
    test(`brand images follow the ${theme} site on a ${system} system`, async ({
        page,
        browserName,
    }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page.emulateMedia({ colorScheme: system });
        await page.goto('/design-showcase');
        const workspace = page.getByRole('region', { name: 'Workspace preview' });
        const wordmark = workspace.getByRole('img', { name: 'iEX UI', exact: true });
        await expect(wordmark).toBeVisible();
        const root = page.locator('html');
        const toggle = page.getByRole('button', { name: 'Toggle theme', exact: true });
        if ((await root.getAttribute('data-theme')) !== system) await toggle.click();
        await expect(root).toHaveAttribute('data-theme', system);
        await toggle.click();
        await expect(root).toHaveAttribute('data-theme', theme);
        await expectDistinctArtwork(wordmark);
        const favicon = page.getByRole('img', { name: 'iEX UI favicon' });
        await expectDistinctArtwork(favicon);

        // Only Chromium emulates the system canvas as well as the media query.
        if (browserName === 'chromium') {
            await page.emulateMedia({ colorScheme: system, forcedColors: 'active' });
            await expectDistinctArtwork(wordmark);
            await expectDistinctArtwork(favicon);
            await page.emulateMedia({ colorScheme: system, forcedColors: 'none' });
        }

        await page.goto('/components/media-gallery');
        await page.getByRole('button', { name: 'View logo variants' }).click();
        await expect(root).toHaveAttribute('data-theme', theme);
        const dialog = page.getByRole('dialog', { name: 'View logo variants' });
        await expectDistinctArtwork(dialog.getByRole('img', { name: 'iEX symbol' }));
        await dialog.getByRole('button', { name: 'Next', exact: true }).click();
        const logotype = dialog.getByRole('img', { name: 'iEX UI logotype' });
        await expectDistinctArtwork(logotype);
        if (browserName === 'chromium') {
            await page.emulateMedia({ colorScheme: system, forcedColors: 'active' });
            await expectDistinctArtwork(logotype);
        }
    });
}
