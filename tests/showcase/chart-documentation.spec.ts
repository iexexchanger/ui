import { expect, test } from '@playwright/test';

/**
 * The copied import must use the public component. Chart-specific renderers are internal and
 * should never require direct installation or imports.
 */
test('Chart Usage and API show only the public entry point', async ({ page }) => {
    await page.goto('/components/chart#usage');
    const usage = page.locator('#usage');
    await expect(usage).toContainText("import { UiChartComponent } from '@ui/components/chart'");
    await expect(page.locator('#api-reference')).toContainText('UiChartComponent');
    await expect(page.locator('#api-reference')).not.toContainText('UiChartPolarComponent');
    await expect(page.locator('#api-reference')).not.toContainText('UiChartCartesianComponent');
});
