import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Tracks DOM order comparisons within one list. Excludes locator work and removes the counter
 * after interaction.
 */
interface NavigationProbeWindow extends Window {
    navigationProbe?: {
        comparisons: number;
        restore: () => void;
    };
}

/**
 * Counts pairwise item comparisons while preserving native behavior. A linear querySelectorAll
 * traversal needs no compareDocumentPosition calls, so the counter detects sorting regardless of
 * machine speed.
 *
 * @param page A page with the entire list mounted.
 * @param selector Selector for the navigation list items.
 */
async function observeNavigationComparisons(page: Page, selector: string): Promise<void> {
    await page.evaluate((itemSelector) => {
        const target = window as NavigationProbeWindow;
        target.navigationProbe?.restore();
        const original = Node.prototype.compareDocumentPosition;
        const probe = {
            comparisons: 0,
            /**
             * Restores the native method after measurement.
             */
            restore: (): void => {
                Node.prototype.compareDocumentPosition = original;
                delete target.navigationProbe;
            },
        };
        Node.prototype.compareDocumentPosition = function (other: Node): number {
            if (
                this instanceof Element &&
                other instanceof Element &&
                this.closest(itemSelector) &&
                other.closest(itemSelector)
            ) {
                probe.comparisons += 1;
            }
            return original.call(this, other);
        };
        target.navigationProbe = probe;
    }, selector);
}

for (const family of ['command', 'combobox'] as const) {
    test(`${family}: keyboard navigation through 5,000 items avoids DOM sorting @performance`, async ({ page }) => {
        await page.goto('/performance');
        await assertFixtureBuild(page);
        await page.getByLabel('Тип списка').selectOption(family);
        await page.getByRole('button', { name: 'Показать 5000 пунктов', exact: true }).click();
        const input = page.getByRole('combobox', {
            name: family === 'command' ? 'Поиск Command' : 'Поиск Combobox',
        });
        await input.click();
        const selector = `ui-${family}-item`;
        await expect(page.locator(selector)).toHaveCount(5000);
        await observeNavigationComparisons(page, selector);
        try {
            await page.keyboard.press(family === 'command' ? 'End' : 'ArrowDown');
            await expect(input).toHaveAttribute('aria-activedescendant', /.+/);
            const result = await page.evaluate((itemSelector) => {
                const target = window as NavigationProbeWindow;
                const highlighted = document
                    .querySelector('[role="combobox"]')
                    ?.getAttribute('aria-activedescendant');
                const selected = highlighted ? document.getElementById(highlighted) : null;
                return {
                    comparisons: target.navigationProbe?.comparisons ?? -1,
                    selected: selected?.textContent?.trim(),
                    count: document.querySelectorAll(itemSelector).length,
                };
            }, selector);
            expect(result.selected).toBe(family === 'command' ? 'Пункт 4999' : 'Пункт 0');
            expect(result.count).toBe(5000);
            expect(result.comparisons).toBe(0);
        } finally {
            await page.evaluate(() => (window as NavigationProbeWindow).navigationProbe?.restore());
        }
    });
}
