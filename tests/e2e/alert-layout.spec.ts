import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

for (const dark of [false, true]) {
    for (const width of [320, 1024]) {
        test(`Alert keeps text and actions visible at width=${width}, dark=${dark}`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.goto('/alert-layout');
            await expect(
                page.getByRole('heading', { name: 'Геометрия встроенных уведомлений' }),
            ).toBeVisible();
            await assertFixtureBuild(page);
            await page
                .locator('html')
                .evaluate((element, value) => element.classList.toggle('dark', value), dark);

            const alerts = page.locator('[data-case]');
            await expect(alerts).toHaveCount(12);
            for (const alert of await alerts.all()) {
                const geometry = await alert.evaluate((element) => {
                    const action = element.querySelector<HTMLElement>('[data-slot="alert-action"]');
                    const sections = Array.from(
                        element.querySelectorAll<HTMLElement>(
                            '[data-slot="alert-title"], [data-slot="alert-description"]',
                        ),
                    );
                    if (!action || sections.length === 0) {
                        throw new Error('The Alert fixture must include an action and text.');
                    }
                    const root = element.getBoundingClientRect();
                    const actionRect = action.getBoundingClientRect();
                    return {
                        rootLeft: root.left,
                        rootRight: root.right,
                        actionTop: actionRect.top,
                        actionLeft: actionRect.left,
                        actionRight: actionRect.right,
                        textBottom: Math.max(
                            ...sections.map((section) => section.getBoundingClientRect().bottom),
                        ),
                        minimumTextWidth: Math.min(
                            ...sections.map((section) => section.getBoundingClientRect().width),
                        ),
                    };
                });

                expect(geometry.minimumTextWidth).toBeGreaterThan(150);
                expect(geometry.actionLeft).toBeGreaterThanOrEqual(geometry.rootLeft);
                expect(geometry.actionRight).toBeLessThanOrEqual(geometry.rootRight);
                if (width === 320) {
                    expect(geometry.actionTop).toBeGreaterThanOrEqual(geometry.textBottom);
                } else {
                    expect(geometry.actionTop).toBeLessThan(geometry.textBottom);
                }
                await expect(
                    alert.getByRole('button', { name: 'Подробнее об изменениях' }),
                ).toBeVisible();
            }

            expect(
                await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBeLessThanOrEqual(width);
        });
    }
}
