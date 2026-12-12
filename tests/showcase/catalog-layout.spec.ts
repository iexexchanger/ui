import { expect, test } from '@playwright/test';

for (const section of ['foundations', 'forms', 'data-display', 'overlays']) {
    /**
     * The shared page mounts several component families together. Checking cards individually
     * would miss duplicate anchors across examples.
     */
    test(`every example in /${section} has unique IDs`, async ({ page }) => {
        await page.goto('/' + section + '#main-content');
        await expect(page.locator('main .example-page__header h1')).toBeVisible();
        await expect(page.locator('.example-grid [data-example-pending]')).toHaveCount(0);
        await expect(page.locator('.example-grid [role=alert]').filter({ hasText: 'Could not load' })).toHaveCount(0);
        const repeated = await page.locator('[id]').evaluateAll((nodes): string[] => {
            const ids = nodes.map((element) => element.id).filter(Boolean);
            return ids.filter((id, index) => ids.indexOf(id) !== index);
        });
        expect(repeated).toEqual([]);
    });
}

for (const theme of ['light', 'dark'] as const) {
    for (const direction of ['ltr', 'rtl'] as const) {
        /**
         * Measures slot bounds inside the narrow card. Hiding horizontal overflow must not mask a
         * clipped final digit.
         */
        test(`OTP fits in a 320 px card in ${theme} ${direction}`, async ({ page }) => {
            await page.setViewportSize({ width: 320, height: 720 });
            await page.emulateMedia({ colorScheme: theme });
            await page.goto('/forms#calendar-examples');
            const toggle = page.getByRole('button', { name: 'Toggle theme' });
            await expect(toggle).toBeVisible();
            const pressed = String(theme === 'dark');
            if ((await toggle.getAttribute('aria-pressed')) !== pressed) {
                await toggle.click();
            }
            await expect(toggle).toHaveAttribute('aria-pressed', pressed);
            await page.locator('html').evaluate((html, dir) => html.setAttribute('dir', dir), direction);

            const otp = page.locator('ui-input-otp').first();
            const slots = otp.locator('ui-input-otp-slot');
            await expect(slots).toHaveCount(6);
            for (const width of [320, 390, 1280]) {
                await page.setViewportSize({ width, height: 720 });
                const layout = await otp.evaluate((element) => {
                    const bounds = element.getBoundingClientRect();
                    const boxes = Array.from(element.querySelectorAll('ui-input-otp-slot'),
                        (slot) => slot.getBoundingClientRect());
                    const documentRoot = element.ownerDocument.documentElement;
                    return {
                        overflow: documentRoot.scrollWidth - documentRoot.clientWidth,
                        visible: boxes.every((box) => box.left >= bounds.left - 1 &&
                            box.right <= bounds.right + 1 && box.width >= 24),
                        widths: boxes.map((box) => Math.round(box.width)),
                    };
                });
                expect(layout.overflow).toBe(0);
                expect(layout.visible).toBe(true);
                if (width === 1280) {
                    expect(layout.widths).toEqual([40, 40, 40, 40, 40, 40]);
                }
            }
        });
    }
}
