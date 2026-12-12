import { expect, test } from '@playwright/test';

for (const theme of ['light', 'dark']) {
    test(`mobile CascadeSelect adjusts its height and scrolls long lists in ${theme}`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/regressions');
        await page.evaluate((dark) => document.documentElement.classList.toggle('dark', dark), theme === 'dark');
        await page.locator('#cascade-mobile-size button[aria-controls]').click();
        const popup = page.locator('.ui-cascade-mobile-drawer[role="dialog"]');
        await expect(popup).toBeVisible();
        await expect.poll(() => popup.evaluate((element) => element.getBoundingClientRect().height)).toBeLessThan(350);
        await expect(popup.getByRole('option')).toHaveCount(2);
        const countriesHeight = await popup.evaluate((element) => element.getBoundingClientRect().height);
        await popup.getByRole('option', { name: /^Один город/ }).click();
        await expect(popup.getByRole('option', { name: 'Единственный город', exact: true })).toBeVisible();
        await expect(popup.getByRole('option')).toHaveCount(1);
        await expect(popup.getByRole('option', { name: /^Много городов/ })).toHaveCount(0);
        await expect.poll(() => popup.evaluate((element) => element.getBoundingClientRect().height)).toBeLessThan(countriesHeight);
        if (theme === 'light') {
            await page.screenshot({ path: testInfo.outputPath('compact-city-light.png'), animations: 'disabled' });
        }
        await popup.getByRole('button', { name: 'Назад', exact: true }).click();
        await popup.getByRole('option', { name: /^Много городов/ }).click();
        const scrolling = popup.locator('.ui-cascade-view').filter({ hasText: 'Мобильный город 60' });
        await expect(scrolling).toHaveCount(1);
        await expect.poll(() => scrolling.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
        expect(await popup.evaluate((element) => element.getBoundingClientRect().height)).toBeLessThanOrEqual(844 * 0.65 + 2);
        await scrolling.hover();
        await page.mouse.wheel(0, 400);
        await expect.poll(() => scrolling.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    });
}

/**
 * Simulates the smaller, offset visual viewport that appears when the keyboard opens. The layout
 * viewport keeps its height, as in Safari on iOS and Chrome on Android.
 */
test('search and results stay in the visual viewport when the keyboard opens', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/regressions');
    await page.locator('#cascade-mobile-size button[aria-controls]').click();
    const popup = page.getByRole('dialog').filter({ has: page.getByRole('option', { name: /^Много городов/ }) });
    await popup.getByRole('option', { name: /^Много городов/ }).click();
    const search = page.locator('.ui-cascade-mobile-drawer input');
    await search.click();

    const visibleArea = { top: 88, height: 300 };
    await page.evaluate(({ top, height }) => {
        const viewport = window.visualViewport;
        if (!viewport) {
            throw new Error('The browser must support VisualViewport.');
        }
        Object.defineProperties(viewport, {
            height: { configurable: true, value: height },
            offsetTop: { configurable: true, value: top },
        });
        viewport.dispatchEvent(new Event('resize'));
        viewport.dispatchEvent(new Event('scroll'));
    }, visibleArea);

    await expect.poll(async () => (await search.boundingBox())?.y ?? 0).toBeGreaterThanOrEqual(visibleArea.top);
    await expect(search).toBeFocused();
    await search.fill('Мобильный город 60');
    const result = page.getByRole('option', { name: 'Мобильный город 60', exact: true });
    await expect.poll(async () => {
        const box = await result.boundingBox();
        return box ? box.y + box.height : Infinity;
    }).toBeLessThanOrEqual(visibleArea.top + visibleArea.height + 1);
    await result.click();
    await expect(page.locator('#cascade-mobile-size button[aria-controls]')).toContainText('Мобильный город 60');
});

/**
 * A phone in landscape may cross the desktop font breakpoint. Mobile search keeps a 16 px font to
 * prevent Safari from zooming on focus.
 */
test('mobile panel search keeps its font size in landscape', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/regressions');
    await page.locator('#cascade-mobile-size button[aria-controls]').click();
    const search = page.locator('.ui-cascade-mobile-drawer input');
    await expect(search).toHaveCSS('font-size', '16px');
});
