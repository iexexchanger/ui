import { expect, test } from '@playwright/test';

/**
 * Checks server-side Intl formatting and reuse of input, label, and ARIA nodes. Resume client
 * modules only after recording the complete server-rendered structure.
 */
test('NumberField preserves server-rendered inputs, IDs, canonical values, and precision during hydration', async ({
    page,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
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
        await page.goto('/number-field', { waitUntil: 'commit' });
        await expect(page.locator('#number-field-fixture')).toHaveAttribute(
            'data-hydrated',
            'pending',
        );
        await expect(page.locator('#number-localized')).toHaveValue('1.234,568');
        await expect(page.locator('#number-percent')).toHaveValue('12.5%');
        await expect(page.locator('#number-percent')).toHaveAttribute('aria-valuenow', '0.125');
        const initial = await page.locator('#number-field-fixture').evaluate((root) => {
            Reflect.set(window, '__iexNumberFieldServerNodes', [
                root,
                ...root.querySelectorAll('*'),
            ]);
            return Array.from(
                root.querySelectorAll('input[role="spinbutton"]'),
                (element) => element.id,
            );
        });
        expect(new Set(initial).size).toBe(initial.length);
        expect(initial.some((id) => id.startsWith('ui-number-field-'))).toBe(true);
        release?.();
        await expect(page.locator('#number-field-fixture')).toHaveAttribute(
            'data-hydrated',
            'ready',
        );
        const reused = await page.evaluate(() => {
            const saved: unknown = Reflect.get(window, '__iexNumberFieldServerNodes');
            return (
                Array.isArray(saved) &&
                saved.length > 0 &&
                saved.every((node: unknown) => node instanceof Node && node.isConnected)
            );
        });
        expect(reused).toBe(true);
        expect(
            await page
                .locator('#number-field-fixture input[role="spinbutton"]')
                .evaluateAll((elements) => elements.map((element) => element.id)),
        ).toEqual(initial);
        const values = await page.locator('#number-form-a').evaluate((element) => {
            if (!(element instanceof HTMLFormElement)) throw new Error('Expected form');
            return Array.from(new FormData(element).entries());
        });
        expect(values).toContainEqual(['localized', '1234.56789']);
        expect(values).toContainEqual(['ratio', '0.125']);
        await page.locator('#number-localized').focus();
        await expect(page.locator('#number-localized')).toHaveValue('1234,56789');
        await page.locator('#number-localized').press('Enter');
        await page.locator('#number-outside').focus();
        await expect(page.locator('#number-value')).toHaveText('1234.56789');
        expect(errors).toEqual([]);
    } finally {
        release?.();
    }
});
