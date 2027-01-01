import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openBeforeHydration } from './hydration';

/**
 * Hold the entry point until the browser has dispatched the physical keystroke and any
 * native activation it produces. The same control must still be present after hydration.
 *
 * @param page Documentation page from the current browser project.
 * @param path Server route containing the example.
 * @param control Native focus target, resolved on the server document.
 * @param key Key to press before Angular registers its live listeners.
 */
async function pressBeforeLoad(
    page: Page,
    path: string,
    control: Locator,
    key: string,
): Promise<void> {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (entry) => {
        if (entry.type() === 'error') errors.push(entry.text());
    });
    const resume = await openBeforeHydration(page, path);
    try {
        await expect(page.locator('script#ng-state')).toBeAttached();
        const original = await control.evaluateHandle((element) => element);
        await control.press(key);
        resume();
        await page.waitForLoadState('load');
        await expect(page.locator('iex-root[ngh]')).toHaveCount(0);
        await page.evaluate(
            () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
        );
        expect(await original.evaluate((element) => element.isConnected)).toBe(true);
        await original.dispose();
        expect(errors).toEqual([]);
    } finally {
        resume();
    }
}

for (const key of ['ArrowDown', 'Enter', 'Space']) {
    test(`pressing ${key} on the early time zone trigger opens exactly one list`, async ({
        page,
    }) => {
        const trigger = page.getByRole('combobox', { name: 'Time zone' });
        await pressBeforeLoad(page, '/docs/providers', trigger, key);
        await expect(trigger).toHaveAttribute('aria-expanded', 'true');
        await expect(page.getByRole('listbox')).toHaveCount(1);
        await expect(page.getByRole('option', { name: 'Tokyo' })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(trigger).toBeFocused();
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await trigger.press('Enter');
        await expect(page.getByRole('listbox')).toHaveCount(1);
    });
}

test('typeahead on a server-rendered Select chooses the next matching option once', async ({
    page,
}) => {
    const trigger = page.getByRole('combobox', { name: 'Time zone' });
    await pressBeforeLoad(page, '/docs/providers', trigger, 't');
    await expect(trigger).toContainText('Toronto');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
});

test('an early calendar arrow moves focus a single day without changing selection', async ({
    page,
}) => {
    const day = page.locator('button[data-slot=calendar-day-button][tabindex="0"]').first();
    await pressBeforeLoad(page, '/create', day, 'ArrowRight');
    const current = page.getByRole('gridcell', { name: /June 17, 2026/ });
    const next = page.getByRole('gridcell', { name: /June 18, 2026/ });
    await expect(next).toBeFocused();
    await expect(current).toHaveAttribute('aria-selected', 'true');
    await next.press('ArrowLeft');
    await expect(current).toBeFocused();
});

test('a native radio arrow delivered before hydration changes the plan once', async ({ page }) => {
    const first = page.getByRole('radio', { name: 'First option', exact: true });
    const second = page.getByRole('radio', { name: 'Second option', exact: true });
    await pressBeforeLoad(page, '/', first, 'ArrowRight');
    await expect(second).toBeFocused();
    await expect(second).toBeChecked();
    await expect(second.locator('..')).toHaveAttribute('data-checked', '');
    await second.press('ArrowLeft');
    await expect(first).toBeChecked();
});

test('an early Create shortcut updates the preview once', async ({ page }) => {
    const theme = page.getByRole('button', { name: 'Dark preview', exact: true });
    await pressBeforeLoad(page, '/create', theme, 'd');
    await expect(theme).toHaveAttribute('aria-pressed', 'true');
    await theme.press('d');
    await expect(theme).toHaveAttribute('aria-pressed', 'false');
});

for (const label of ['Only me', 'Anyone with link']) {
    test(`two early role changes leave the final selection at ${label}`, async ({ page }) => {
        const resume = await openBeforeHydration(page, '/create');
        const last = page.getByRole('radio', { name: label, exact: true });
        const other = page.getByRole('radio', { name: 'Workspace', exact: true });
        try {
            await other.press('Space');
            await expect(other).toBeChecked();
            await last.press('Space');
            await expect(last).toBeChecked();
        } finally {
            resume();
        }
        await page.waitForLoadState('load');
        await expect(page.locator('iex-root[ngh]')).toHaveCount(0);
        await expect(last).toBeChecked();
        await expect(last.locator('..')).toHaveAttribute('data-checked', '');
    });
}
