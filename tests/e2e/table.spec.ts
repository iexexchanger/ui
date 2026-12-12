import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Reads the rendered text alignment relative to the numeric cell’s logical edges.
 *
 * @param cell A native table cell containing one numeric text run.
 * @returns Space between the content and the logical end, plus the available page width.
 */
async function numericAlignment(
    cell: Locator,
): Promise<{ inset: number; padding: number; fontVariant: string }> {
    return cell.evaluate((element) => {
        const range = element.ownerDocument.createRange();
        range.selectNodeContents(element);
        const text = range.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        const rtl = style.direction === 'rtl';
        return {
            inset: rtl ? text.left - box.left : box.right - text.right,
            padding: Number.parseFloat(rtl ? style.paddingLeft : style.paddingRight),
            fontVariant: style.fontVariantNumeric,
        };
    });
}

for (const width of [390, 1280]) {
    for (const dark of [false, true]) {
        test(`native Table: ${width}px ${dark ? 'dark' : 'light'} LTR/RTL geometry`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.goto('/table');
            await assertFixtureBuild(page);
            await expect(page.locator('#table-fixture')).toHaveAttribute('data-hydrated', 'ready');
            if (dark) {
                await page.getByRole('button', { name: 'Toggle table theme', exact: true }).click();
            }
            const table = page.getByRole('table', { name: 'Open invoices', exact: true });
            await expect(table).toHaveCount(1);
            await expect(table.locator('thead th').first()).toHaveAttribute('scope', 'col');
            await expect(table.locator('tbody th').first()).toHaveAttribute('scope', 'row');
            await expect(table.locator('tfoot td').first()).toHaveAttribute('colspan', '2');
            await expect(page.getByRole('region', { name: 'Invoice list' })).toBeVisible();
            for (const rtl of [false, true]) {
                if (rtl) {
                    await page
                        .getByRole('button', { name: 'Toggle table RTL', exact: true })
                        .click();
                }
                const numeric = table.locator('tbody tr').first().locator('td').last();
                const alignment = await numericAlignment(numeric);
                expect(Math.abs(alignment.inset - alignment.padding)).toBeLessThan(2);
                expect(alignment.fontVariant).toContain('tabular-nums');
                const dimensions = await page.evaluate(() => ({
                    viewport: innerWidth,
                    page: document.documentElement.scrollWidth,
                    wrappedWidth: document.querySelector('#table-wrapped')?.clientWidth ?? 0,
                    wrappedScroll: document.querySelector('#table-wrapped')?.scrollWidth ?? 0,
                }));
                expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport + 1);
                expect(dimensions.wrappedScroll).toBeLessThanOrEqual(dimensions.wrappedWidth + 1);
            }
        });
    }
}

test('Table: focus only named overflowing region, native header action and no extra row focus', async ({
    page,
}) => {
    await page.goto('/table');
    await assertFixtureBuild(page);
    await expect(page.locator('#table-fixture')).toHaveAttribute('data-hydrated', 'ready');
    const container = page.locator('#table-scroll');
    await expect(container).toHaveAttribute('tabindex', '0');
    await expect(page.locator('#table-fit')).toHaveAttribute('tabindex', '-1');
    await expect(page.locator('#table-unnamed')).toHaveAttribute('tabindex', '-1');
    await page.locator('#table-before').focus();
    await page.keyboard.press('Tab');
    await expect(container).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => container.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    await page.keyboard.press('Tab');
    await expect(page.locator('#table-sort')).toBeFocused();
    await expect(page.locator('#table-scroll tbody tr[tabindex]')).toHaveCount(0);
    const head = page.locator('#table-sort').locator('..');
    await expect(head).not.toHaveAttribute('aria-sort');
    await page.keyboard.press('Enter');
    await expect(head).toHaveAttribute('aria-sort', 'ascending');
    await page.keyboard.press('Enter');
    await expect(head).toHaveAttribute('aria-sort', 'descending');
});

test('Table: density affects rendered rows, selected styling and sticky header survives scroll', async ({
    page,
}) => {
    await page.goto('/table');
    await assertFixtureBuild(page);
    await expect(page.locator('#table-fixture')).toHaveAttribute('data-hydrated', 'ready');
    const row = page.locator('#table-scroll tbody tr').first();
    const initialHeight = await row.evaluate((element) => element.getBoundingClientRect().height);
    await page.getByRole('button', { name: 'Compact density', exact: true }).click();
    await expect(page.locator('#table-scroll table')).toHaveAttribute('data-density', 'compact');
    const compactHeight = await row.evaluate((element) => element.getBoundingClientRect().height);
    await page.getByRole('button', { name: 'Comfortable density', exact: true }).click();
    await expect(page.locator('#table-scroll table')).toHaveAttribute(
        'data-density',
        'comfortable',
    );
    const comfortableHeight = await row.evaluate(
        (element) => element.getBoundingClientRect().height,
    );
    expect(initialHeight - compactHeight).toBeCloseTo(4, 1);
    expect(comfortableHeight - initialHeight).toBeCloseTo(8, 1);
    const selectedBackground = await row.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
    );
    await page.getByRole('button', { name: 'Toggle selected row', exact: true }).click();
    await expect(row).not.toHaveAttribute('data-selected');
    await expect
        .poll(() => row.evaluate((element) => getComputedStyle(element).backgroundColor))
        .not.toBe(selectedBackground);
    const container = page.locator('#table-scroll');
    await container.evaluate((element) => {
        element.scrollTop = 140;
    });
    await expect
        .poll(async () => {
            const box = await container.boundingBox();
            const header = await page.locator('#table-scroll thead th').first().boundingBox();
            if (!box || !header) {
                return 100;
            }
            return Math.abs(header.y - box.y);
        })
        .toBeLessThan(2);
    await expect(page.locator('#table-scroll thead th').first()).toHaveCSS('position', 'sticky');
});

/**
 * Checks each axis in a separate region so scrolling on a second axis cannot hide Home or End
 * failures in any of the three browsers.
 */
test('Table: vertical keyboard scrolling and logical RTL horizontal edges', async ({ page }) => {
    await page.goto('/table');
    await assertFixtureBuild(page);
    await expect(page.locator('#table-fixture')).toHaveAttribute('data-hydrated', 'ready');
    const vertical = page.locator('#table-vertical');
    await expect(vertical).toHaveAttribute('tabindex', '0');
    expect(await vertical.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
    await vertical.focus();
    await page.keyboard.press('PageDown');
    await expect.poll(() => vertical.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press('Home');
    await expect.poll(() => vertical.evaluate((element) => element.scrollTop)).toBe(0);
    await page.keyboard.press('End');
    await expect
        .poll(() =>
            vertical.evaluate((element) =>
                Math.abs(element.scrollTop - (element.scrollHeight - element.clientHeight)),
            ),
        )
        .toBeLessThan(1);
    await page.keyboard.press('ArrowUp');
    await expect
        .poll(() =>
            vertical.evaluate(
                (element) => element.scrollHeight - element.clientHeight - element.scrollTop,
            ),
        )
        .toBeGreaterThan(0);
    const horizontal = page.locator('#table-horizontal');
    for (const rtl of [false, true]) {
        if (rtl) {
            await page.getByRole('button', { name: 'Toggle table RTL', exact: true }).click();
            await expect(horizontal).toHaveCSS('direction', 'rtl');
        }
        await horizontal.focus();
        await page.keyboard.press('End');
        await expect
            .poll(() =>
                horizontal.evaluate(
                    (element) =>
                        Math.abs(element.scrollLeft) - (element.scrollWidth - element.clientWidth),
                ),
            )
            .toBeCloseTo(0, 0);
        if (rtl) {
            expect(await horizontal.evaluate((element) => element.scrollLeft)).toBeLessThan(0);
        }
        await page.keyboard.press('Home');
        await expect.poll(() => horizontal.evaluate((element) => element.scrollLeft)).toBe(0);
        await page.keyboard.press(rtl ? 'ArrowLeft' : 'ArrowRight');
        await expect
            .poll(() => horizontal.evaluate((element) => Math.abs(element.scrollLeft)))
            .toBeGreaterThan(0);
    }
});
