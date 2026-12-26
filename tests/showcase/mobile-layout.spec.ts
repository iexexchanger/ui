import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';

for (const width of [320, 390]) {
    test(`preview and installation controls wrap at ${width}px with double text`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/components/accordion');
        await expect(page.locator('.package-manager-tabs')).toBeVisible();
        await page.evaluate(async () => {
            document.documentElement.style.fontSize = '200%';
            await document.fonts.ready;
        });
        const controls = page.locator(
            '.component-preview-toolbar, .installation-methods, .package-manager-tabs',
        );
        await expect(controls).toHaveCount(3);
        await expect
            .poll(() =>
                page.evaluate(
                    () =>
                        document.documentElement.scrollWidth - document.documentElement.clientWidth,
                ),
            )
            .toBe(0);
        for (const button of await controls.getByRole('button').all()) {
            const bounds = await button.boundingBox();
            expect(bounds).not.toBeNull();
            if (bounds) {
                expect(bounds.x).toBeGreaterThanOrEqual(0);
                expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
            }
        }
    });
}

// Discover the same family list that supplies the generated reference.
const guides = readdirSync(new URL('../../docs/components/', import.meta.url)).filter((file) =>
    file.endsWith('.md'),
);
for (const guide of guides) {
    const family = guide.slice(0, -3);
    test(`${family} fits the narrowest preview with enlarged text`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto('/components/' + family);
        const preview = page.locator('[data-preview-viewport]');
        await expect(
            preview
                .locator('iex-component-preview > :not(p[role=status]), .example-grid > *')
                .first(),
        ).toBeAttached();
        await page.evaluate(async () => {
            document.documentElement.style.fontSize = '200%';
            await document.fonts.ready;
            await new Promise(requestAnimationFrame);
        });
        await expect
            .poll(() =>
                preview.evaluate((element) => {
                    const root = document.documentElement;
                    return [
                        root.scrollWidth - root.clientWidth,
                        element.scrollWidth - element.clientWidth,
                    ];
                }),
            )
            .toEqual([0, 0]);
    });
}

test.describe('Touch forms', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

    for (const route of ['/components/combobox', '/forms#combobox-examples']) {
        test('clearing a prefilled value keeps search closed on ' + route, async ({ page }) => {
            await page.goto(route);
            const field = page
                .locator('ui-combobox-input:has(input[aria-label="Framework"])')
                .first();
            const editor = field.locator('input');
            await expect(editor).toHaveValue('Angular');
            await field.locator('button:not([aria-expanded])').tap();
            await expect(editor).toHaveValue('');
            await expect(editor).toBeFocused();
            const arrow = field.locator('button[aria-expanded]');
            await expect(arrow).toHaveAttribute('aria-expanded', 'false');
            await arrow.tap();
            const picker = page.getByRole('dialog', { name: 'Framework' });
            await expect(picker.getByRole('combobox')).toBeFocused();
            await picker.getByRole('option', { name: 'Vue', exact: true }).tap();
            await expect(picker).toBeHidden();
            await expect(editor).toHaveValue('Vue');
        });
    }
});

test.describe('Touch selection', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

    test('the selection column accepts taps outside the visible checkbox without moving rows', async ({
        page,
    }) => {
        await page.goto('/components/data-table');
        const table = page.locator('[data-preview-viewport] ui-data-table').first();
        const checkbox = table.locator('thead input[type="checkbox"]').first();
        const row = table.locator('tbody tr').first();
        await expect(checkbox).toBeEnabled();
        await checkbox.scrollIntoViewIfNeeded();
        const height = await row.evaluate((node) => node.getBoundingClientRect().height);
        const box = await checkbox.boundingBox();
        if (!box) throw new Error('The table checkbox must be visible.');
        const initial = await checkbox.isChecked();
        await page.touchscreen.tap(box.x - 4, box.y + box.height / 2);
        await expect(checkbox).toBeChecked({ checked: !initial });
        expect(await row.evaluate((node) => node.getBoundingClientRect().height)).toBe(height);
    });
});
