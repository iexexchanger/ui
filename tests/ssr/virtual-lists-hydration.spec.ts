import { expect, test } from '@playwright/test';

/**
 * The server renders the initial command window and the closed field’s label. The client must
 * reuse those nodes during hydration, then switch windows without losing focus.
 */
test('virtual lists preserve server nodes and indexes into the full collection', async ({ page, request }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    const route = '/virtual-lists';
    const response = await request.get(route);
    const repeated = await request.get(route);
    expect(response.ok()).toBe(true);
    expect(repeated.ok()).toBe(true);
    const first = await response.text();
    const second = await repeated.text();
    expect(first).toContain('ngh=');
    expect(first).toContain('Вариант 4500');
    expect(first).not.toContain('cdk-overlay-container');
    const ids = [...first.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...second.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])).toEqual(ids);
    const count = first.match(/aria-setsize="5000"/g)?.length ?? 0;
    expect(count).toBeGreaterThan(1);
    expect(count).toBeLessThanOrEqual(32);

    let allowScripts: (() => void) | undefined;
    const scripts = new Promise<void>((resolve) => {
        allowScripts = resolve;
    });
    await page.route(/\.m?js(?:\?.*)?$/, async (intercepted) => {
        await scripts;
        await intercepted.continue();
    });
    try {
        await page.goto(route, { waitUntil: 'commit' });
        const fixture = page.locator('#virtual-lists');
        const command = page.getByRole('combobox', { name: 'Команда' });
        const field = page.getByRole('combobox', { name: 'Выбор' });
        const firstRow = page.locator('ui-command-list [aria-posinset="1"]');
        await expect(fixture).toHaveAttribute('data-hydrated', 'pending');
        await expect(field).toHaveValue('Вариант 4500');
        await expect(firstRow).toContainText('Вариант 0');
        await expect(command).toBeVisible();
        const nodes = await page.locator('#virtual-lists input[role="combobox"], ui-command-list [aria-posinset="1"]').elementHandles();
        expect(nodes).toHaveLength(3);
        allowScripts?.();
        await expect(fixture).toHaveAttribute('data-hydrated', 'ready');
        for (const node of nodes) {
            expect(await node.evaluate((element) => element.isConnected)).toBe(true);
        }
        await command.press('End');
        await expect(page.locator('ui-command-list [aria-posinset="5000"]')).toBeInViewport();
        await command.press('Enter');
        await expect(page.locator('#virtual-command')).toHaveText('4999');
        await field.click();
        await field.fill('alias-4210');
        await expect(page.locator('ui-combobox-list [aria-setsize="1"]')).toContainText('Вариант 4210');
        await field.press('Enter');
        await expect(field).toHaveValue('Вариант 4210');
        await expect(page.locator('#virtual-choice')).toHaveText('4210');
        expect(errors).toEqual([]);
    } finally {
        allowScripts?.();
    }
});
