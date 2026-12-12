import { expect, test } from '@playwright/test';

/**
 * A collapsed Code Block must reuse its server-rendered nodes and ARIA relationships. Delaying
 * scripts separates server markup from the first client render.
 */
test('Code Block reuses server-rendered code and preserves aria-controls', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    let release: (() => void) | undefined;
    const allowed = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(/\.(?:m?js)(?:\?.*)?$/, async (route) => {
        await allowed;
        await route.continue();
    });
    try {
        await page.goto('/code-block', { waitUntil: 'commit' });
        await expect(page.locator('#code-block-fixture')).toHaveAttribute(
            'data-hydrated',
            'pending',
        );
        const controls = await page
            .getByRole('button', { name: 'Раскрыть исходник', exact: true })
            .getAttribute('aria-controls');
        expect(controls).toMatch(/^ui-code-block-/);
        await page
            .locator('ui-code-block')
            .first()
            .evaluate((element) => {
                // Angular renders both the code markup and the copy button’s SVG. Hydration must
                // reuse every server-rendered node in this tree.
                const nodes = [element, ...element.querySelectorAll('*')];
                Reflect.set(window, '__iexCodeBlockServerNodes', nodes);
            });
        release?.();
        await expect(page.locator('#code-block-fixture')).toHaveAttribute('data-hydrated', 'ready');
        const preserved = await page.evaluate(() => {
            const nodes: unknown = Reflect.get(window, '__iexCodeBlockServerNodes');
            return (
                Array.isArray(nodes) &&
                nodes.length > 0 &&
                nodes.every((node: unknown) => node instanceof Node && node.isConnected)
            );
        });
        expect(preserved).toBe(true);
        const expand = page.getByRole('button', { name: 'Раскрыть исходник', exact: true });
        await expect(expand).toHaveAttribute('aria-controls', controls ?? '');
        await expand.click();
        await expect(
            page.locator('ui-code-block').first().locator('[data-slot="code-block-line"]'),
        ).toHaveCount(4);
        expect(errors).toEqual([]);
    } finally {
        release?.();
    }
});
