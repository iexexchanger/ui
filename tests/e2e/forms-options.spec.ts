import { expect, test, type Locator } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * A full-width InputGroup must leave space for its adjacent action even when the parent
 * is narrower than the input's intrinsic width. Measure the shared border in both directions.
 */
test('ButtonGroup keeps a single-line InputGroup beside its action', async ({ page }) => {
    await page.goto('/forms-options');
    await assertFixtureBuild(page);
    const row = page.locator('[data-message-row]');
    const field = row.locator('ui-input-group');
    const action = row.getByRole('button');
    const input = row.getByRole('textbox');
    await input.fill('رسالة طويلة لاختبار اتجاه النص '.repeat(8));
    for (const width of [1280, 320]) {
        await page.setViewportSize({ width, height: 800 });
        for (const direction of ['ltr', 'rtl']) {
            await page
                .locator('html')
                .evaluate((root, dir) => root.setAttribute('dir', dir), direction);
            const fieldBox = await field.boundingBox();
            const buttonBox = await action.boundingBox();
            const inputBox = await input.boundingBox();
            if (!fieldBox || !buttonBox || !inputBox) {
                throw new Error('The message field and action must both be visible.');
            }
            expect(inputBox.width).toBeGreaterThan(24);
            expect(buttonBox.y).toBeCloseTo(fieldBox.y, 0);
            expect(buttonBox.height).toBeCloseTo(fieldBox.height, 0);
            if (direction === 'ltr') {
                expect(buttonBox.x).toBeCloseTo(fieldBox.x + fieldBox.width, 0);
            } else {
                expect(fieldBox.x).toBeCloseTo(buttonBox.x + buttonBox.width, 0);
            }
        }
    }
});

/**
 * A narrow column on a desktop has the same constraints as a phone with enlarged text.
 * Test the individual Input Group and the field next to an external action.
 */
test('inline actions leave usable text space in a narrow column', async ({ page }) => {
    await page.goto('/forms-options');
    await assertFixtureBuild(page);
    await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
    });
    const addon = page.locator('[data-hidden-focus-addon]');
    const row = page.locator('[data-message-row]');
    const field = page.locator('#forms-visible-input');
    for (const container of [addon.locator('..'), row]) {
        await container.evaluate((node) => {
            node.style.width = '128px';
        });
    }
    for (const direction of ['ltr', 'rtl']) {
        await page
            .locator('html')
            .evaluate((root, dir) => root.setAttribute('dir', dir), direction);
        await addon.click();
        await expect(field).toBeFocused();
        for (const input of [field, row.getByRole('textbox')]) {
            await input.fill('42');
            await expect(input).toHaveValue('42');
            const textWidth = await input.evaluate((node) => {
                const style = getComputedStyle(node);
                return (
                    node.clientWidth -
                    parseFloat(style.paddingLeft) -
                    parseFloat(style.paddingRight)
                );
            });
            expect(textWidth).toBeGreaterThanOrEqual(24);
        }
        expect(await row.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
    }
});

/**
 * Measures the buttons in a mixed row after production CSS takes effect.
 *
 * @param group The ButtonGroup containing Select and the adjacent action.
 * @returns Control heights and top edges in CSS pixels.
 */
async function mixedControlGeometry(group: Locator): Promise<{
    readonly selectHeight: number;
    readonly buttonHeight: number;
    readonly selectTop: number;
    readonly buttonTop: number;
}> {
    return group.evaluate((element) => {
        const select = element.querySelector('ui-select-trigger button');
        const button = element.querySelector(':scope > button');
        if (!select || !button) {
            throw new Error('The group must contain a Select and an adjacent button.');
        }
        const selectBounds = select.getBoundingClientRect();
        const buttonBounds = button.getBoundingClientRect();
        return {
            selectHeight: selectBounds.height,
            buttonHeight: buttonBounds.height,
            selectTop: selectBounds.top,
            buttonTop: buttonBounds.top,
        };
    });
}

for (const scheme of ['light', 'dark'] as const) {
    for (const direction of ['ltr', 'rtl'] as const) {
        test(`ButtonGroup aligns Select and its adjacent button in ${scheme}/${direction}`, async ({ page }) => {
            await page.goto('/forms-options');
            await assertFixtureBuild(page);
            await page.evaluate(({ dark, dir }) => {
                document.documentElement.classList.toggle('dark', dark);
                document.documentElement.dir = dir;
            }, { dark: scheme === 'dark', dir: direction });
            for (const viewport of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
                await page.setViewportSize(viewport);
                for (const selector of [
                    '[data-mixed-size="sm"]',
                    '[data-mixed-size="default"]',
                    '[data-mixed-size="lg"]',
                    '[data-custom-height]',
                    '[data-direct-trigger]',
                ]) {
                    const bounds = await mixedControlGeometry(page.locator(selector));
                    expect(bounds.buttonHeight).toBe(bounds.selectHeight);
                    expect(bounds.buttonTop).toBe(bounds.selectTop);
                }
                expect((await mixedControlGeometry(page.locator('[data-custom-height]'))).selectHeight).toBe(48);
                const vertical = await mixedControlGeometry(page.locator('[data-vertical-controls]'));
                expect(vertical.selectHeight).toBe(40);
                expect(vertical.buttonHeight).toBe(32);
            }
        });
    }
}

test('InputGroup skips fields hidden by CSS and honors a visible descendant override', async ({ page }) => {
    await page.goto('/forms-options');
    await assertFixtureBuild(page);
    for (const mode of ['display', 'visibility', 'ancestor', 'override']) {
        await page.getByLabel('Способ скрытия').selectOption(mode);
        await page.locator('[data-hidden-focus-addon]').click();
        await expect(page.locator(mode === 'override' ? '#forms-hidden-input' : '#forms-visible-input')).toBeFocused();
    }
});

test('Input preserves a late native aria-invalid value when the override is removed', async ({ page }) => {
    await page.goto('/forms-options');
    await assertFixtureBuild(page);
    const input = page.getByRole('textbox', { name: 'Нативный ARIA', exact: true });
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await page.getByRole('button', { name: 'Внешнее ARIA', exact: true }).click();
    await expect(input).toHaveAttribute('aria-invalid', 'spelling');
    await page.getByRole('button', { name: 'Снять invalid', exact: true }).click();
    await expect(input).toHaveAttribute('aria-invalid', 'spelling');
});

test('selecting the same Combobox option closes the panel without an extra valueChanges event', async ({ page }) => {
    await page.goto('/forms-options');
    await assertFixtureBuild(page);
    const input = page.getByRole('combobox', { name: 'Повторный выбор', exact: true });
    await input.click();
    await page.getByRole('option', { name: 'Почта', exact: true }).click();
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('[data-combobox-changes]')).toHaveText('0');
    await expect(page.locator('[data-combobox-pristine]')).toHaveText('true');
    await input.click();
    await page.getByRole('option', { name: 'Telegram', exact: true }).click();
    await expect(page.locator('[data-combobox-changes]')).toHaveText('1');
    await expect(page.locator('[data-combobox-pristine]')).toHaveText('false');
});
