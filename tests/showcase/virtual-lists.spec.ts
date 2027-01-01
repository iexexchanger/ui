import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';

/**
 * Checks that the linked list contains the active row, that its index reflects the full result
 * set, and that scrolling leaves it visible.
 */
async function expectActiveRow(field: Locator, position: number, size: number): Promise<void> {
    await expect
        .poll(() =>
            field.evaluate((input) => {
                const documentRef = input.ownerDocument;
                const list = documentRef.getElementById(input.getAttribute('aria-controls') ?? '');
                const row = documentRef.getElementById(
                    input.getAttribute('aria-activedescendant') ?? '',
                );
                if (!list || !row || !list.contains(row)) return null;
                const viewport = list.getBoundingClientRect();
                const bounds = row.getBoundingClientRect();
                return {
                    position: Number(row.getAttribute('aria-posinset')),
                    size: Number(row.getAttribute('aria-setsize')),
                    visible: bounds.top >= viewport.top - 1 && bounds.bottom <= viewport.bottom + 1,
                    focus: documentRef.activeElement === input,
                };
            }),
        )
        .toEqual({ position, size, visible: true, focus: true });
}

for (const family of ['command', 'combobox'] as const) {
    /**
     * Jumping between the first and last rows exceeds the render buffer. Manual scrolling and
     * filtering must update the window without restoring an outdated highlight. An empty
     * search announces the projected message while the field keeps focus.
     */
    test(
        family + ' bounds the DOM for 5,000 options and preserves keyboard selection',
        async ({ page }) => {
            await page.goto('/components/' + family + '#examples');
            await page.getByRole('button', { name: 'Try 5000 ' + family + ' options' }).click();
            const input = page.getByRole('combobox', { name: 'Virtual ' + family + ' search' });
            await input.click();
            await expectActiveRow(input, 1, 5000);
            const list = page.locator('ui-' + family + '-list:has([aria-setsize="5000"])');
            expect(await list.getByRole('option').count()).toBeLessThanOrEqual(32);
            await input.press('ArrowUp');
            await expectActiveRow(input, 5000, 5000);
            expect(await list.getByRole('option').count()).toBeLessThanOrEqual(32);
            await list.evaluate((element) => {
                element.scrollTop = element.scrollHeight / 2;
            });
            await expect(input).not.toHaveAttribute('aria-activedescendant', /.+/);
            await expect(list.locator('[aria-posinset="2501"]')).toHaveCount(1);
            await input.fill('unmatched-query');
            const empty = page.locator('ui-' + family + '-empty:visible');
            await expect(empty).toHaveRole('status');
            await expect(empty).toHaveText(
                family === 'command' ? 'No actions found' : 'No locations found',
            );
            await expect(input).toBeFocused();
            await expect(input).not.toHaveAttribute('aria-activedescendant', /.+/);

            await input.fill('alias-4012');
            await expectActiveRow(input, 1, 1);
            await expect(empty).toHaveCount(0);
            await input.press('Enter');
            if (family === 'combobox') {
                await expect(input).toHaveValue('Location 4012');
                await expect(input).toHaveAttribute('aria-expanded', 'false');
            } else {
                await expect(page.getByTestId('virtual-command-result')).toHaveText('action-4012');
            }
        },
    );
}
