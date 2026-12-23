import { expect, test, type Locator } from '@playwright/test';
import { chooseOption } from '../helpers/ui-actions';

test.use({ reducedMotion: 'reduce' });

/**
 * Reads the browser’s DOMRect in CSS pixels. With fractional preview padding, Playwright in
 * Firefox can lose precision when subtracting corner coordinates. DOMRect preserves the exact 224
 * px width without rounding.
 * @param locator The panel, content area, or open dialog.
 * @returns The visible UI region’s bounding rectangle.
 * @throws If the element has no layout box to measure.
 */
async function bounds(
    locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
    const box = await locator.evaluate((element) => {
        if (!element.getClientRects().length) return null;
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
    });
    if (!box) throw new Error('Could not measure ' + locator.toString());
    return box;
}

/**
 * Page controls change the actual Sidebar state. Offcanvas mode must leave no space reserved until
 * navigation reopens.
 */
test('Sidebar supports width and style changes, rail controls, keyboard navigation, and offcanvas mode', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components/sidebar');
    const demo = page.locator('iex-sidebar-detailed-examples');
    const sidebar = demo.locator('ui-sidebar');
    const trigger = demo.locator('[uiSidebarTrigger]');
    const panel = demo.locator('[data-slot="sidebar-container"]');
    await expect(sidebar).toHaveAttribute('data-mode', 'desktop');
    await expect(trigger).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await chooseOption(page, demo.getByRole('combobox', { name: 'Width' }), '\u200e14 rem');
    await expect.poll(async () => (await bounds(panel)).width).toBe(224);
    await chooseOption(page, demo.getByRole('combobox', { name: 'Variant' }), 'Floating');
    await expect(sidebar).toHaveAttribute('data-variant', 'floating');
    await expect.poll(async () => (await bounds(panel)).y - (await bounds(sidebar)).y).toBe(8);
    await demo.locator('[uiSidebarRail]').click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(async () => (await bounds(panel)).width).toBe(48);
    const overview = sidebar.getByRole('button', { name: 'Overview', exact: true });
    await expect(overview).toHaveAccessibleName('Overview');
    await expect(sidebar.getByRole('searchbox')).toHaveCount(0);
    await trigger.press('Control+b');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await chooseOption(page, demo.getByRole('combobox', { name: 'Variant' }), 'Inset');
    await chooseOption(page, demo.getByRole('combobox', { name: 'Collapse' }), 'Offcanvas');
    await trigger.click();
    await expect(sidebar.locator('nav')).toBeHidden();
    await expect.poll(async () => (await bounds(sidebar)).width).toBe(0);
    await trigger.press('Meta+b');
    await expect(sidebar.locator('nav')).toBeVisible();
    await chooseOption(page, demo.getByRole('combobox', { name: 'Side', exact: true }), 'End');
    const content = demo.locator('[uiSidebarInset]');
    await expect.poll(async () => (await bounds(sidebar)).x > (await bounds(content)).x).toBe(true);
    await page.getByRole('button', { name: 'Right-to-left preview' }).click();
    await expect.poll(async () => (await bounds(sidebar)).x < (await bounds(content)).x).toBe(true);
});

/**
 * Compact preview leaves the browser viewport unchanged. Exiting removes the open portal and
 * restores the collapsed state.
 */
test('Sidebar responds to container width and preserves selection across views', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components/sidebar');
    const demo = page.locator('iex-sidebar-detailed-examples');
    const sidebar = demo.locator('ui-sidebar');
    const trigger = demo.locator('[uiSidebarTrigger]');
    const compact = page.getByRole('button', { name: 'Compact preview' });
    await expect(trigger).toBeVisible();
    await trigger.click();
    await expect(sidebar).toHaveAttribute('data-collapsible', 'icon');
    await compact.click();
    await expect(sidebar).toHaveAttribute('data-mode', 'mobile');
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Workspace sections' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Archive' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(demo.getByRole('heading', { name: 'Archive' })).toBeVisible();
    await compact.click();
    await expect(sidebar).toHaveAttribute('data-mode', 'desktop');
    await expect(sidebar).toHaveAttribute('data-collapsible', 'icon');
    await expect(sidebar.getByRole('button', { name: 'Archive' })).toHaveAttribute(
        'aria-current',
        'page',
    );
});

/**
 * On phones, a Sheet opens on the left or right. Check direction changes, nested navigation,
 * search, and focus restoration.
 */
test('RTL Sidebar opens a modal menu on the right edge at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto('/components/sidebar');
    const demo = page.locator('iex-sidebar-detailed-examples');
    const trigger = demo.locator('[uiSidebarTrigger]');
    await expect(trigger).toBeVisible();
    await page.getByRole('button', { name: 'Right-to-left preview' }).click();
    await trigger.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Workspace sections' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('direction', 'rtl');
    await expect(dialog).toHaveAttribute('data-swipe-direction', 'right');
    await expect
        .poll(async () => {
            const { x, width } = await bounds(dialog);
            return Math.round(x + width);
        })
        .toBe(320);
    const search = dialog.getByRole('searchbox');
    await search.fill('arch');
    await expect(dialog.getByRole('button', { name: 'Archive' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Overview' })).toHaveCount(0);
    await search.clear();
    await dialog.getByRole('button', { name: 'Projects' }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Website' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(demo.getByRole('heading', { name: 'Website' })).toBeVisible();
    await trigger.press('Control+b');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await chooseOption(page, demo.getByRole('combobox', { name: 'Variant' }), 'Floating');
    await chooseOption(page, demo.getByRole('combobox', { name: 'Collapse' }), 'None');
    await expect(trigger).toBeHidden();
    await expect(demo.locator('nav')).toBeVisible();
    const sidebar = await bounds(demo.locator('ui-sidebar'));
    const panel = await bounds(demo.locator('[data-slot="sidebar-container"]'));
    expect(panel.x - sidebar.x).toBe(8);
    expect(sidebar.x + sidebar.width - panel.x - panel.width).toBe(8);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});
