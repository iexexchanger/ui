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
