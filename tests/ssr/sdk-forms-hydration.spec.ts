import { expect, test } from '@playwright/test';

/**
 * Compares the server-rendered input and its attributes before and after form hydration.
 * Playwright retains the DOM handle without setting browser globals.
 */
test('a form with typeahead preserves the server-rendered input and its ARIA attributes during hydration', async ({
    page,
    request,
}) => {
    const response = await request.get('/sdk-forms');
    expect(response.ok()).toBe(true);
    const html = await response.text();
    expect(html).toContain('Название проекта');
    expect(html).toContain('data-hydrated="pending"');
    expect(html).toContain('Apollo');
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    let release: (() => void) | undefined;
    const scriptsAllowed = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(/\.(?:m?js)(?:\?.*)?$/, async (route) => {
        await scriptsAllowed;
        await route.continue();
    });
    try {
        await page.goto('/sdk-forms', { waitUntil: 'commit' });
        await expect(page.locator('#sdk-forms')).toHaveAttribute('data-hydrated', 'pending');
        const input = page.locator('#project-name');
        const original = await input.elementHandle();
        if (!original) throw new Error('Server-rendered input not found.');
        // Angular removes jsaction after event replay. All other attributes and their values are
        // part of the public DOM and must remain intact.
        const attributes = await input.evaluate((element) =>
            Object.fromEntries(
                Array.from(element.attributes)
                    .filter((attribute) => attribute.name !== 'jsaction')
                    .map((attribute) => [attribute.name, attribute.value]),
            ),
        );
        release?.();
        await expect(page.locator('#sdk-forms')).toHaveAttribute('data-hydrated', 'ready');
        expect(
            await original.evaluate(
                (element) => element === document.querySelector('#project-name'),
            ),
        ).toBe(true);
        await expect(input).not.toHaveAttribute('jsaction');
        expect(
            await input.evaluate((element) =>
                Object.fromEntries(
                    Array.from(element.attributes).map((attribute) => [
                        attribute.name,
                        attribute.value,
                    ]),
                ),
            ),
        ).toEqual(attributes);
        await expect(input).toHaveValue('Apollo');
        await input.fill('Atlas');
        await page.getByRole('switch', { name: 'Уведомления' }).press('Space');
        await page.getByRole('combobox', { name: 'Регион' }).press('ArrowDown');
        await page.getByRole('option', { name: 'Бета', exact: true }).click();
        await expect(page.locator('#project-model')).toHaveText('Atlas|true|b');
        await page.getByRole('button', { name: 'Применить проект', exact: true }).click();
        await expect(page.locator('#project-form')).toContainText('["project","Atlas"]');
        expect(errors).toEqual([]);
    } finally {
        release?.();
    }
});
