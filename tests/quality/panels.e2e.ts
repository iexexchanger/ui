import { expect, test } from '@playwright/test';
import { capture } from './capture';

/**
 * Cover the actual open surfaces as well as the workspace pilot. Each capture
 * checks the accessible name, fitting width, focus return and document overflow.
 */
for (const slug of [
    'dialog',
    'drawer',
    'sheet',
    'select',
    'combobox',
    'date-picker',
    'dynamic-form',
]) {
    for (const mode of ['phone', 'desktop'] as const) {
        test(`${slug} open state on ${mode}`, async ({ page }, info) => {
            const mobile = mode === 'phone';
            const width = mobile ? 320 : 1280;
            await page.setViewportSize({ width, height: 800 });
            await page.clock.setFixedTime(new Date('2026-06-17T12:00:00Z'));
            await page.goto('/components/' + slug + (slug === 'dynamic-form' ? '#examples' : ''));
            const preview = page.getByRole('region', { name: 'Interactive preview' }).first();
            if (mobile) {
                await page.getByRole('button', { name: 'Toggle theme', exact: true }).click();
                await page.locator('html').evaluate((node) => node.setAttribute('dir', 'rtl'));
            }
            const control =
                slug === 'dynamic-form'
                    ? page.getByRole('button', { name: 'Edit invitation' })
                    : preview
                          .locator('ui-' + slug + ' button:visible,ui-' + slug + ' input:visible')
                          .first();
            await control.click();
            const popup = page.locator('[role=dialog]:visible,[role=listbox]:visible').first();
            await expect(popup).toBeVisible();
            if (slug === 'select' && !mobile) {
                // The selector engine treats the labelled-by combobox as an embedded
                // value. Check the browser's actual computed name for this popup.
                const session = await page.context().newCDPSession(page);
                try {
                    const id = await popup.getAttribute('id');
                    expect(await control.getAttribute('aria-controls')).toBe(id);
                    const { nodes } = await session.send('Accessibility.getFullAXTree');
                    expect(
                        nodes
                            .filter((node) => node.role?.value === 'listbox')
                            .map((node) => node.name?.value),
                    ).toEqual(['Select a fruit']);
                } finally {
                    await session.detach();
                }
            } else await expect(popup).toHaveAccessibleName(/\S/);
            await page.evaluate(() => document.fonts.ready);
            await expect
                .poll(async () => {
                    const box = await popup.boundingBox();
                    return !!box && box.x >= -1 && box.x + box.width <= width + 1;
                })
                .toBe(true);
            await capture(popup, slug + '-open-' + mode, info);
            await page.keyboard.press('Escape');
            await expect(popup).toBeHidden();
            await expect(control).toBeFocused();
            expect(
                await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBeLessThanOrEqual(width + 1);
        });
    }
}
