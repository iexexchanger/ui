import { expect, test } from '@playwright/test';

/**
 * The selected time zone sits in the middle of a long, grouped list. Opening it from the
 * keyboard exposes both scroll controls without starting hover scrolling.
 */
test.beforeEach(async ({ page }): Promise<void> => {
    await page.goto('/components/select#examples');
    await page.getByRole('combobox', { name: 'Time zone', exact: true }).press('Enter');
    await expect(page.getByRole('listbox')).toBeVisible();
});

/**
 * Measure the SVG against the panel edge as well as the options. A centered glyph inside a
 * very short control still looks cramped, especially against the rounded bottom corners.
 */
test('Select leaves space on both sides of each centered scroll arrow', async ({
    page,
}): Promise<void> => {
    const panel = page.locator('[data-ui-select-overlay]');
    for (const direction of ['down', 'up']) {
        const control = panel.locator(`[data-slot="select-scroll-${direction}-button"]`);
        await expect(control).toBeVisible();
        // During entry the panel is scaled. Read all rectangles in the same frame so
        // the icon and its enclosing controls share one transform.
        await expect(async (): Promise<void> => {
            const { bounds, icon, popup } = await control.evaluate((button) => {
                const svg = button.querySelector('svg');
                const overlay = button.closest('[data-ui-select-overlay]');
                if (!svg || !overlay) throw new Error('Expected a Select panel and arrow icon.');
                /**
                 * Keep the viewport measurements serializable across browser engines.
                 */
                const measure = (
                    element: Element,
                ): Pick<DOMRect, 'x' | 'y' | 'width' | 'height'> => {
                    const { x, y, width, height } = element.getBoundingClientRect();
                    return { x, y, width, height };
                };
                return { bounds: measure(button), icon: measure(svg), popup: measure(overlay) };
            });
            const above = icon.y - bounds.y;
            const below = bounds.y + bounds.height - icon.y - icon.height;
            expect({ strip: bounds.height, glyph: icon.height }).toEqual({ strip: 34, glyph: 14 });
            expect(Math.min(above, below)).toBeGreaterThanOrEqual(10);
            expect(Math.abs(above - below)).toBeLessThan(1);
            expect(icon.x + icon.width / 2).toBeCloseTo(popup.x + popup.width / 2, 0);
        }).toPass({ timeout: 2000 });
    }
});

/**
 * Home and End must reveal the entire focused option, including when a group label or the
 * list's own padding would otherwise keep the corresponding arrow visible.
 */
test('Select keeps the first and last options clear of the scroll arrows', async ({
    page,
}): Promise<void> => {
    const list = page.getByRole('listbox');
    const options = list.getByRole('option');
    const up = page.locator('[data-slot="select-scroll-up-button"]');
    const down = page.locator('[data-slot="select-scroll-down-button"]');

    await page.keyboard.press('End');
    await expect(options.last()).toBeFocused();
    await expect(down).toBeHidden();
    await expect(options.last()).toBeInViewport({ ratio: 1 });
    await expect(up).toBeVisible();

    await page.keyboard.press('Home');
    await expect(options.first()).toBeFocused();
    await expect(up).toBeHidden();
    await expect(options.first()).toBeInViewport({ ratio: 1 });
    await expect(down).toBeVisible();
});

/**
 * The lower arrow should scroll to the end without taking focus or selecting an option.
 * Escape must still return the user to the original trigger.
 */
test('hovering over the lower Select arrow scrolls to the last option', async ({
    page,
}): Promise<void> => {
    const trigger = page.getByRole('combobox', { name: 'Time zone', exact: true });
    const down = page.locator('[data-slot="select-scroll-down-button"]');
    const lastOption = page.getByRole('listbox').getByRole('option').last();
    await expect(lastOption).not.toBeInViewport();
    await down.hover();
    await expect(down).toBeHidden();
    await expect(lastOption).toBeInViewport({ ratio: 1 });
    await expect(lastOption).toHaveAttribute('aria-selected', 'false');
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});
