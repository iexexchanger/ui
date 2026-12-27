import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Read all three portal positions in the same frame. Device pixel rounding can move
 * a pane by a fraction of a CSS pixel, so compare the integral scroll distance.
 */
async function menuPositions(page: Page): Promise<number[]> {
    return page
        .getByRole('menu')
        .evaluateAll((menus) => menus.map((menu) => Math.round(menu.getBoundingClientRect().top)));
}

/**
 * Only the root trigger is inside the scroll container. The two submenus live in
 * separate portals and receive no scroll event from their own DOM ancestors. Even a
 * sub-millisecond transition on the CDK pane can delay its transform by a frame.
 */
test('three menu levels move together when only the outer trigger scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/components/dropdown-menu#examples');
    const container = page.locator('[data-example="menu-nested"]');
    await page.addStyleTag({
        content: `
            [data-example="menu-nested"] { height: 150px; overflow: auto; }
            [data-example="menu-nested"]::after { content: ""; display: block; height: 200px; }
        `,
    });
    await container.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    const trigger = container.getByRole('button', { name: 'Export' });
    await trigger.press('Enter');
    await page.getByRole('menuitem', { name: 'Tables' }).press('ArrowRight');
    await page.getByRole('menuitem', { name: 'Additional options' }).press('ArrowRight');
    await expect(page.getByRole('menuitem', { name: 'JSON' })).toBeFocused();
    const panes = page.locator('.ui-anchored-overlay-pane').filter({ has: page.getByRole('menu') });
    await expect(panes).toHaveCount(3);
    for (const pane of await panes.all()) {
        await expect(pane).toHaveCSS('transition-duration', '0s');
    }
    // Allow the first ResizeObserver delivery and its scheduled placement to finish.
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((done) => {
            requestAnimationFrame(() => requestAnimationFrame(() => done()));
        });
    });
    const before = await menuPositions(page);
    expect(before).toHaveLength(3);
    await container.evaluate((element) => element.scrollBy(0, 24));
    await expect.poll(() => menuPositions(page)).toEqual(before.map((top) => top - 24));
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('menu')).toHaveCount(2);
    await expect(page.getByRole('menuitem', { name: 'Additional options' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(trigger).toBeFocused();
});
