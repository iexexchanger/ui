import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Checks active row visibility and hit testing after CDK scrolling. A mounted row may still be
 * covered by a scroll indicator.
 *
 * @param page A page with a virtual Select open.
 * @returns Whether the entire row is visible, its center is reachable, and the panel fits in the
 * window.
 */
async function activeGeometry(page: Page): Promise<{
    readonly rowVisible: boolean;
    readonly centerOwned: boolean;
    readonly panelInside: boolean;
    readonly controlsOverlap: boolean;
}> {
    return page.getByRole('listbox').evaluate((list) => {
        const id = list.getAttribute('aria-activedescendant');
        const option = id ? document.getElementById(id) : null;
        const panel = list.closest('[data-ui-select-overlay]');
        if (!option || !panel)
            return {
                rowVisible: false,
                centerOwned: false,
                panelInside: false,
                controlsOverlap: true,
            };
        const row = option.getBoundingClientRect();
        const area = list.getBoundingClientRect();
        const popup = panel.getBoundingClientRect();
        const visual = window.visualViewport;
        const top = visual?.offsetTop ?? 0;
        const left = visual?.offsetLeft ?? 0;
        const width = visual?.width ?? window.innerWidth;
        const height = visual?.height ?? window.innerHeight;
        const target = document.elementFromPoint(
            row.left + row.width / 2,
            row.top + row.height / 2,
        );
        const controls = panel.querySelectorAll(
            '[data-slot="select-scroll-up-button"], [data-slot="select-scroll-down-button"]',
        );
        const controlsOverlap = [...controls].some((control) => {
            const bounds = control.getBoundingClientRect();
            return (
                Math.min(row.right, bounds.right) - Math.max(row.left, bounds.left) > 1 &&
                Math.min(row.bottom, bounds.bottom) - Math.max(row.top, bounds.top) > 1
            );
        });
        return {
            rowVisible: row.height > 0 && row.top >= area.top - 1 && row.bottom <= area.bottom + 1,
            centerOwned: target !== null && option.contains(target),
            panelInside:
                popup.top >= top - 1 &&
                popup.left >= left - 1 &&
                popup.bottom <= top + height + 1 &&
                popup.right <= left + width + 1,
            controlsOverlap,
        };
    });
}

for (const height of [300, 200, 150]) {
    test(`virtual Select keeps search and a row accessible in a ${height}px window`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 400, height });
        await page.goto('/select-virtual');
        await assertFixtureBuild(page);
        await expect(page.locator('#select-virtual-fixture')).toHaveAttribute(
            'data-hydrated',
            'ready',
        );
        await page.getByLabel('Включить поиск').check();
        const trigger = page.getByRole('combobox', { name: 'Виртуальный выбор', exact: true });
        await trigger.click();
        await page.mouse.move(0, 0);
        const search = page.locator('[data-ui-select-search-input]');
        await expect(search).toBeFocused();
        await search.press('ArrowDown');
        await expect
            .poll(() =>
                page.getByRole('listbox').evaluate((list) => {
                    const id = list.getAttribute('aria-activedescendant');
                    return id ? document.getElementById(id)?.textContent?.trim() : null;
                }),
            )
            .toBe('Вариант 4501');
        await expect
            .poll(() => activeGeometry(page))
            .toEqual({
                rowVisible: true,
                centerOwned: true,
                panelInside: true,
                controlsOverlap: false,
            });
        await search.fill('4999');
        await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(1);
        await expect
            .poll(() => activeGeometry(page))
            .toEqual({
                rowVisible: true,
                centerOwned: true,
                panelInside: true,
                controlsOverlap: false,
            });
        expect(await page.getByRole('option').count()).toBeLessThan(100);
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('virtual-value')).toHaveText('"4999"');
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
}

test('resizing virtual Select restores scroll arrows while keeping a row and search accessible', async ({
    page,
}) => {
    await page.setViewportSize({ width: 400, height: 300 });
    await page.goto('/select-virtual');
    await assertFixtureBuild(page);
    await expect(page.locator('#select-virtual-fixture')).toHaveAttribute('data-hydrated', 'ready');
    await page.getByLabel('Включить поиск').check();
    await page.getByRole('combobox', { name: 'Виртуальный выбор', exact: true }).click();
    await page.mouse.move(0, 0);
    const search = page.locator('[data-ui-select-search-input]');
    await search.press('ArrowDown');
    const panel = page.locator('[data-ui-select-overlay]');
    await expect(panel).toHaveAttribute('data-ui-select-scroll-controls', 'hidden');
    await page.setViewportSize({ width: 400, height: 200 });
    await search.press('ArrowDown');
    await expect
        .poll(() => activeGeometry(page))
        .toEqual({
            rowVisible: true,
            centerOwned: true,
            panelInside: true,
            controlsOverlap: false,
        });
    await page.setViewportSize({ width: 400, height: 844 });
    await expect(panel).not.toHaveAttribute('data-ui-select-scroll-controls', 'hidden');
    await search.press('ArrowDown');
    await expect
        .poll(() => activeGeometry(page))
        .toEqual({
            rowVisible: true,
            centerOwned: true,
            panelInside: true,
            controlsOverlap: false,
        });
    await expect(search).toBeFocused();
});

test('virtual Select supports End with fractional rem sizes', async ({ page }) => {
    await page.setViewportSize({ width: 400, height: 844 });
    await page.goto('/select-virtual');
    await assertFixtureBuild(page);
    await expect(page.locator('#select-virtual-fixture')).toHaveAttribute('data-hydrated', 'ready');
    await page.evaluate(() => {
        document.documentElement.style.fontSize = '17.3px';
    });
    await page.getByRole('combobox', { name: 'Виртуальный выбор', exact: true }).click();
    await page.mouse.move(0, 0);
    const list = page.getByRole('listbox');
    await expect(list).toBeFocused();
    await list.press('End');
    await expect
        .poll(() => activeGeometry(page))
        .toEqual({
            rowVisible: true,
            centerOwned: true,
            panelInside: true,
            controlsOverlap: false,
        });
    await expect(page.getByRole('option', { name: 'Вариант 4999', exact: true })).toHaveAttribute(
        'data-highlighted',
        'true',
    );
    expect(await page.getByRole('option').count()).toBeLessThan(100);
});

test('virtual Select leaves a full row below search in a short window with CSS zoom', async ({
    page,
}) => {
    await page.setViewportSize({ width: 400, height: 300 });
    await page.goto('/select-virtual');
    await assertFixtureBuild(page);
    await expect(page.locator('#select-virtual-fixture')).toHaveAttribute('data-hydrated', 'ready');
    await page.evaluate(() => {
        document.documentElement.style.zoom = '1.25';
    });
    await page.getByLabel('Включить поиск').check();
    await page.getByRole('combobox', { name: 'Виртуальный выбор', exact: true }).click();
    await page.mouse.move(0, 0);
    const search = page.locator('[data-ui-select-search-input]');
    await search.press('ArrowDown');
    await expect
        .poll(() => activeGeometry(page))
        .toEqual({
            rowVisible: true,
            centerOwned: true,
            panelInside: true,
            controlsOverlap: false,
        });
    await expect(search).toBeFocused();
});
