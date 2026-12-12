import { expect, test } from '@playwright/test';

/**
 * Checks reuse of server-rendered Attachment and Trace content. The browser creates the Blob
 * preview after hydration. Static nodes and generated ARIA relationships must retain their
 * identity.
 */
test('Attachment and Trace hydrate server nodes and ARIA relationships before creating a Blob preview', async ({
    page,
}) => {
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
        await page.goto('/attachment-trace', { waitUntil: 'commit' });
        await expect(page.locator('#attachment-trace-fixture')).toHaveAttribute(
            'data-hydrated',
            'pending',
        );
        await expect(page.locator('#attachment-blob-preview img')).toHaveCount(0);
        const initial = await page.locator('#attachment-trace-fixture').evaluate((root) => {
            const nodes = [root, ...root.querySelectorAll('*')];
            Reflect.set(window, '__iexAttachmentTraceNodes', nodes);
            return [...root.querySelectorAll('[aria-controls]')].map((element) =>
                element.getAttribute('aria-controls'),
            );
        });
        expect(initial.some((value) => value?.startsWith('ui-trace-details-'))).toBe(true);
        release?.();
        await expect(page.locator('#attachment-trace-fixture')).toHaveAttribute(
            'data-hydrated',
            'ready',
        );
        await expect(page.locator('#attachment-blob-preview img')).toHaveAttribute('src', /^blob:/);
        const preserved = await page.evaluate(() => {
            const nodes: unknown = Reflect.get(window, '__iexAttachmentTraceNodes');
            return (
                Array.isArray(nodes) &&
                nodes.length > 0 &&
                nodes.every((node: unknown) => node instanceof Node && node.isConnected)
            );
        });
        expect(preserved).toBe(true);
        const current = await page
            .locator('#attachment-trace-fixture [aria-controls]')
            .evaluateAll((elements) =>
                elements.map((element) => element.getAttribute('aria-controls')),
            );
        expect(current).toEqual(initial);
        await page.locator('#trace-controlled-trigger').click();
        await expect(page.locator('#trace-controlled-details')).toBeVisible();
        expect(errors).toEqual([]);
    } finally {
        release?.();
    }
});
