import { expect, test } from '@playwright/test';

/**
 * Delays client modules to inspect the native server table, then verifies reuse of its container,
 * sections, caption, and cells after hydration.
 */
test('Table preserves server nodes and enables accessible scrolling after hydration', async ({
    page,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') {
            errors.push(message.text());
        }
    });
    let release: (() => void) | undefined;
    const allowed = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(/\.(?:m?js)(?:\?.*)?$/, async (route) => {
        await allowed;
        await route.continue();
    });
    try {
        await page.goto('/table', { waitUntil: 'commit' });
        await expect(page.locator('#table-fixture')).toHaveAttribute('data-hydrated', 'pending');
        await expect(page.locator('#table-scroll')).toHaveAttribute('tabindex', '-1');
        await expect(page.locator('#table-scroll')).not.toHaveAttribute('role');
        await expect(page.getByRole('table', { name: 'Open invoices', exact: true })).toHaveCount(
            1,
        );
        const structure = await page.locator('#table-scroll table').evaluate((element) => {
            const selectors = [
                '#table-scroll',
                '#table-scroll table',
                '#table-scroll caption',
                '#table-scroll thead',
                '#table-scroll tbody',
                '#table-scroll tfoot',
                '#table-scroll tbody tr',
                '#table-scroll tbody td',
            ];
            Reflect.set(
                window,
                '__iexTableServerNodes',
                selectors.map((selector) => document.querySelector(selector)),
            );
            return Array.from(element.children, (child) => child.tagName);
        });
        expect(structure).toEqual(['CAPTION', 'THEAD', 'TBODY', 'TFOOT']);
        release?.();
        await expect(page.locator('#table-fixture')).toHaveAttribute('data-hydrated', 'ready');
        await expect(page.locator('#table-scroll')).toHaveAttribute('role', 'region');
        await expect(page.locator('#table-scroll')).toHaveAttribute(
            'aria-labelledby',
            'table-fixture-heading',
        );
        const reused = await page.evaluate(() => {
            const selectors = [
                '#table-scroll',
                '#table-scroll table',
                '#table-scroll caption',
                '#table-scroll thead',
                '#table-scroll tbody',
                '#table-scroll tfoot',
                '#table-scroll tbody tr',
                '#table-scroll tbody td',
            ];
            const saved: unknown = Reflect.get(window, '__iexTableServerNodes');
            if (!Array.isArray(saved) || saved.length !== selectors.length) {
                return false;
            }
            return saved.every((node: unknown, index: number) => {
                const selector = selectors[index];
                return (
                    selector !== undefined &&
                    node instanceof Element &&
                    document.querySelector(selector) === node
                );
            });
        });
        expect(reused).toBe(true);
        await page.locator('#table-before').focus();
        await page.keyboard.press('Tab');
        await expect(page.locator('#table-scroll')).toBeFocused();
        expect(errors).toEqual([]);
    } finally {
        release?.();
    }
});
