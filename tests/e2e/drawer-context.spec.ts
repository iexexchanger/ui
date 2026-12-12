import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    test(`Drawer tracks local context and retains its own dimensions at ${viewport.width}px`, async ({ page }, testInfo) => {
        await page.setViewportSize(viewport);
        await page.goto('/drawer-context');
        await assertFixtureBuild(page);
        await page.locator('#drawer-context-open').click();
        const popup = page.locator('.verification-context-drawer[role="dialog"]');
        const host = page.locator('.cdk-global-overlay-wrapper').filter({ has: popup });
        const densityButton = popup.locator('#drawer-context-density');
        await expect(popup).toBeVisible();
        await expect(host).toHaveClass(/\blight\b/);
        await expect(host).toHaveAttribute('dir', 'rtl');
        await expect(host).toHaveAttribute('lang', 'ar');
        await expect(popup).toHaveCSS('background-color', 'rgb(240, 244, 250)');
        await expect(popup).toHaveCSS('font-family', 'monospace');
        await expect(popup).toHaveCSS('--drawer-context-brand', 'rgb(120, 40, 180)');
        await expect(densityButton).toHaveCSS('height', '44px');
        await page.screenshot({ path: testInfo.outputPath('drawer-context-light-rtl.png'), animations: 'disabled' });

        await densityButton.click();
        await expect(densityButton).toHaveCSS('height', '28px');
        await popup.locator('#drawer-context-direction').click();
        await expect(host).toHaveAttribute('dir', 'ltr');
        await expect(host).toHaveAttribute('lang', 'ru');
        await popup.locator('#drawer-context-theme').click();
        await expect(host).toHaveClass(/\bdark\b/);
        await expect(popup).toHaveCSS('background-color', 'rgb(24, 36, 58)');
        await expect(densityButton).toHaveCSS('height', '28px');
        await page.screenshot({ path: testInfo.outputPath('drawer-context-dark-compact.png'), animations: 'disabled' });

        await popup.locator('#drawer-context-nested-open').click();
        const child = page.locator('.verification-context-child[role="dialog"]');
        await expect(child).toBeVisible();
        await expect(child).toHaveCSS('background-color', 'rgb(24, 36, 58)');
        await expect(child.locator('#drawer-context-child-action')).toHaveCSS('height', '28px');
        await expect.poll(() => child.evaluate((element) => (element as HTMLElement).offsetHeight)).toBeLessThan(300);
        await child.getByRole('button', { name: 'Закрыть панель', exact: true }).click();
        await expect(child).toHaveCount(0);
        await expect.poll(() => popup.evaluate((element) => (element as HTMLElement).offsetHeight)).toBe(430);

        await popup.getByRole('button', { name: 'Закрыть панель', exact: true }).click();
        await expect(popup).toBeHidden();
        await page.locator('#drawer-context-open').click();
        await expect(popup).toBeVisible();
        await expect(host).toHaveAttribute('dir', 'ltr');
        await expect(popup).toHaveCSS('background-color', 'rgb(24, 36, 58)');
        await expect(densityButton).toHaveCSS('height', '28px');
    });
}
