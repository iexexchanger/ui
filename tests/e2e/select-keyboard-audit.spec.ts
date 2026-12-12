import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/select-keyboard-audit');
    await assertFixtureBuild(page);
    await expect(page.locator('#select-keyboard-audit')).toHaveAttribute('data-ready', 'ready');
});

for (const virtual of [true, false]) {
    for (const multiple of [true, false]) {
        test(`typeahead works after filtering with virtual=${virtual}, multiple=${multiple}`, async ({
            page,
        }) => {
            await page.locator('#keyboard-virtual').setChecked(virtual);
            await page.locator('#keyboard-multiple').setChecked(multiple);
            const trigger = page.locator('#keyboard-search-trigger');
            await trigger.click();
            const input = page.locator('[data-ui-select-search-input]');
            await input.fill('Zebra');
            await expect(
                page.getByRole('option', { name: 'Zebra available', exact: true }),
            ).toBeVisible();
            await input.press('Enter');
            await expect(page.locator('#keyboard-value')).toHaveText(
                multiple ? '["zebra"]' : '"zebra"',
            );
            if (multiple) await input.press('Escape');
            await expect(trigger).toHaveAttribute('aria-expanded', 'false');
            await expect(trigger).toBeFocused();

            await trigger.press('a');

            await expect(page.locator('#keyboard-value')).toHaveText(
                multiple ? '["zebra"]' : '"alpha"',
            );
            await expect(trigger).toHaveAttribute('aria-expanded', String(multiple));
            if (multiple) {
                const active = page.locator('[data-ui-select-search-input]');
                const id = await active.getAttribute('aria-activedescendant');
                expect(id).toBeTruthy();
                if (!id) throw new Error('No accessible active option found.');
                await expect(page.locator(`[id="${id}"]`)).toHaveText('Alpha available');
            }
        });
    }
}

test('Tab and Shift+Tab reach editing hosts on both sides of Select', async ({ page }) => {
    const trigger = page.locator('#keyboard-navigation-trigger');
    await trigger.click();
    await page.getByRole('listbox').press('Tab');
    await expect(page.locator('#keyboard-target')).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await trigger.click();
    await page.getByRole('listbox').press('Shift+Tab');
    await expect(page.locator('#keyboard-before')).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

for (const target of ['excluded', 'collapse'] as const) {
    test(`Tab skips ${target}`, async ({ page }) => {
        await page.locator('#keyboard-case').selectOption(target);
        await page.locator('#keyboard-navigation-trigger').click();
        await page.getByRole('listbox').press('Tab');
        await expect(page.locator('#keyboard-after')).toBeFocused();
    });
}

test('Tab reaches a visible target inside a visibility:hidden ancestor', async ({ page }) => {
    await page.locator('#keyboard-case').selectOption('override');
    await expect(page.locator('#keyboard-target')).toBeVisible();
    await page.locator('#keyboard-navigation-trigger').click();
    await page.getByRole('listbox').press('Tab');
    await expect(page.locator('#keyboard-target')).toBeFocused();
});

test('positive tabindex preserves native order relative to an editing host', async ({ page }) => {
    await page.locator('#keyboard-case').selectOption('positive');
    const trigger = page.locator('#keyboard-navigation-trigger');
    // The consumer’s extensible trigger controller supplies the native boundary. The test uses the
    // actual Select algorithm, Tab events, and neighboring elements.
    await trigger.evaluate((element) => element.setAttribute('tabindex', '2'));
    await trigger.click();
    await page.getByRole('listbox').press('Tab');
    await expect(page.locator('#keyboard-after')).toBeFocused();
    await trigger.click();
    await page.getByRole('listbox').press('Shift+Tab');
    await expect(page.locator('#keyboard-before')).toBeFocused();
});
