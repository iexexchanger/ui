import { expect, test } from '@playwright/test';

/**
 * Checks data-backed Select output before JavaScript loads and verifies node reuse during
 * hydration. A closed panel avoids rendering 5,000 rows on the server while still providing the
 * selected label and generated trigger ID.
 */
test('virtual Select preserves the server label, ID, and nodes before opening a bounded window', async ({
    page,
    request,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    const first = await request.get('/select-virtual');
    const second = await request.get('/select-virtual');
    expect(first.ok()).toBe(true);
    expect(second.ok()).toBe(true);
    const firstHtml = await first.text();
    const secondHtml = await second.text();
    expect(firstHtml).toContain('Вариант 4500');
    expect(firstHtml).toContain('ngh=');
    expect(firstHtml).not.toContain('cdk-overlay-container');
    expect(firstHtml).not.toContain('role="option"');
    const firstId = firstHtml.match(/id="(ui-select-trigger-[^"]+)"/)?.[1];
    const secondId = secondHtml.match(/id="(ui-select-trigger-[^"]+)"/)?.[1];
    expect(firstId).toBeTruthy();
    expect(secondId).toBe(firstId);

    let release: (() => void) | undefined;
    const allowed = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(/\.(?:m?js)(?:\?.*)?$/, async (route) => {
        await allowed;
        await route.continue();
    });
    try {
        await page.goto('/select-virtual', { waitUntil: 'commit' });
        const fixture = page.locator('#select-virtual-fixture');
        const trigger = page.locator('ui-select-trigger button');
        await expect(fixture).toHaveAttribute('data-hydrated', 'pending');
        await expect(trigger).toContainText('Вариант 4500');
        await expect(trigger).toHaveAttribute('id', firstId ?? '');
        await expect(page.locator('[role="option"], .cdk-overlay-pane')).toHaveCount(0);
        await trigger.evaluate((button) => {
            Reflect.set(window, '__iexVirtualSelectServerNodes', [
                button.closest('ui-select'),
                button,
                button.querySelector('ui-select-value'),
            ]);
        });
        release?.();
        await expect(fixture).toHaveAttribute('data-hydrated', 'ready');
        expect(
            await page.evaluate(() => {
                const nodes: unknown = Reflect.get(window, '__iexVirtualSelectServerNodes');
                return (
                    Array.isArray(nodes) &&
                    nodes.length === 3 &&
                    nodes.every((node: unknown) => node instanceof Node && node.isConnected)
                );
            }),
        ).toBe(true);
        await expect(trigger).toHaveAttribute('id', firstId ?? '');
        await trigger.click();
        const list = page.getByRole('listbox');
        await expect(list).toBeVisible();
        await expect(
            list.getByRole('option', { name: 'Вариант 4500', exact: true }),
        ).toHaveAttribute('aria-selected', 'true');
        await expect.poll(() => list.getByRole('option').count()).toBeGreaterThan(0);
        expect(await list.getByRole('option').count()).toBeLessThan(100);
        expect(await page.locator('[data-slot="select-content"] *').count()).toBeLessThan(600);
        expect(errors).toEqual([]);
    } finally {
        release?.();
    }
});
