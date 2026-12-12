import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Exercises NumberField through native input, focus, keyboard, and FormData events. The fixture
 * uses only public APIs and no external services.
 */
test.describe('NumberField', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/number-field');
        await assertFixtureBuild(page);
        await expect(page.locator('#number-field-fixture')).toHaveAttribute(
            'data-hydrated',
            'ready',
        );
    });

    test('localized drafts preserve precision, caret position, and canonical FormData', async ({ page }) => {
        const input = page.locator('#number-localized');
        await expect(input).toHaveValue('1.234,568');
        await input.focus();
        await expect(input).toHaveValue('1234,56789');
        await input.press('Enter');
        await page.locator('#number-outside').focus();
        await expect(page.locator('#number-value')).toHaveText('1234.56789');
        await input.fill('12,50');
        await input.evaluate((element) => {
            if (!(element instanceof HTMLInputElement)) throw new Error('Expected input');
            element.setSelectionRange(2, 2);
        });
        await expect(page.locator('#number-value')).toHaveText('12.5');
        expect(
            await input.evaluate((element) =>
                element instanceof HTMLInputElement ? element.selectionStart : null,
            ),
        ).toBe(2);
        await page.locator('#number-submit-a').click();
        await expect(page.locator('#number-form-data')).toContainText('["localized","12.5"]');
    });

    test('percent mode uses model units for the value, ARIA, and form submission', async ({ page }) => {
        const input = page.locator('#number-percent');
        await expect(input).toHaveValue('12.5%');
        await expect(input).toHaveAttribute('aria-valuenow', '0.125');
        await input.fill('25');
        await expect(page.locator('#number-ratio-value')).toHaveText('0.25');
        await expect(input).toHaveAttribute('aria-valuenow', '0.25');
        await expect(input).toHaveAttribute('aria-valuetext', '25%');
        await page.locator('#number-submit-a').click();
        await expect(page.locator('#number-form-data')).toContainText('["ratio","0.25"]');
    });

    test('reactive, template-driven, and Signal Forms receive numbers and parse errors', async ({ page }) => {
        await page.locator('#number-reactive').fill('4.5');
        await expect(page.locator('#number-reactive-value')).toHaveText('4.5');
        await page.locator('#number-template').fill('6.25');
        await expect(page.locator('#number-template-value')).toHaveText('6.25');
        await page.locator('#number-signal').fill('7.5');
        await expect(page.locator('#number-signal-value')).toHaveText('7.5');
        await expect(page.locator('#number-signal-invalid')).toHaveText('false');
        const serialized = await page.locator('#number-signal-form').evaluate((element) => {
            if (!(element instanceof HTMLFormElement)) throw new Error('Expected form');
            return Array.from(new FormData(element).entries());
        });
        expect(serialized).toHaveLength(1);
        expect(serialized[0]?.[1]).toBe('7.5');
        await page.locator('#number-signal').fill('bad');
        await expect(page.locator('#number-signal-invalid')).toHaveText('true');
        await expect(page.locator('#number-signal')).toHaveAttribute('aria-invalid', 'true');
        expect(
            await page
                .locator('#number-signal')
                .evaluate(
                    (element) =>
                        element instanceof HTMLInputElement && element.validity.customError,
                ),
        ).toBe(true);
    });

    test('the first fieldset legend, external form owner, and canceled reset follow native behavior', async ({
        page,
    }) => {
        await page.locator('#number-toggle-fieldset').click();
        await expect(page.locator('#number-owned')).toBeDisabled();
        await expect(page.locator('#number-legend')).toBeEnabled();
        await page.locator('#number-legend').fill('3');
        await page.locator('#number-submit-a').click();
        await expect(page.locator('#number-form-data')).not.toContainText('["owned",');
        await expect(page.locator('#number-form-data')).toContainText('["legend","3"]');
        await page.locator('#number-toggle-fieldset').click();
        await page.locator('#number-owned').fill('8');
        await page.locator('#number-toggle-owner').click();
        await page.locator('#number-read-b').click();
        await expect(page.locator('#number-form-data')).toContainText('["owned","8"]');
        await page.locator('#number-localized').fill('12,5');
        await page.locator('#number-toggle-cancel-reset').click();
        await page.locator('#number-reset').click();
        await expect(page.locator('#number-value')).toHaveText('12.5');
        await page.locator('#number-toggle-cancel-reset').click();
        await page.locator('#number-reset').click();
        await expect(page.locator('#number-value')).toHaveText('1234.56789');
        await expect(page.locator('#number-owned')).toHaveValue('8');
    });

    test('composed parts, read-only fields, and Arabic digits preserve keyboard controls and limits', async ({
        page,
    }) => {
        const composed = page.locator('#number-composed');
        await composed.press('ArrowUp');
        await expect(composed).toHaveValue('0.3');
        const root = page.locator('ui-number-field').filter({ has: composed });
        await root.locator('[data-slot="number-field-increment"]').click();
        await expect(composed).toHaveValue('0.4');
        await expect(composed).toBeFocused();
        await expect(page.locator('#number-disabled')).toBeDisabled();
        const readonly = page.locator('#number-readonly');
        await readonly.focus();
        await readonly.press('ArrowUp');
        await expect(readonly).toHaveValue('12.5');
        await page.locator('#number-arabic').fill('٢٬٣٤٥٫٥');
        await expect(page.locator('#number-arabic')).toHaveAttribute('aria-valuenow', '2345.5');
        await page.locator('#number-toggle-rtl').click();
        await expect(page.locator('#number-field-fixture')).toHaveAttribute('dir', 'rtl');
    });
});

/**
 * Measures a shared control size across theme and direction pairs. The screenshot captures the
 * page without any extra test padding.
 */
for (const scenario of [
    { width: 390, dark: false, rtl: false },
    { width: 390, dark: true, rtl: true },
    { width: 1280, dark: false, rtl: true },
    { width: 1280, dark: true, rtl: false },
] as const) {
    test(`NumberField geometry ${scenario.width} ${scenario.dark ? 'dark' : 'light'} ${scenario.rtl ? 'rtl' : 'ltr'}`, async ({
        page,
    }, testInfo) => {
        await page.setViewportSize({ width: scenario.width, height: 900 });
        await page.goto('/number-field');
        await assertFixtureBuild(page);
        await expect(page.locator('#number-field-fixture')).toHaveAttribute(
            'data-hydrated',
            'ready',
        );
        await page.evaluate(
            (dark) => document.documentElement.classList.toggle('dark', dark),
            scenario.dark,
        );
        if (scenario.rtl) await page.locator('#number-toggle-rtl').click();
        await page.locator('#number-reactive').fill('bad');
        await expect(page.locator('#number-reactive')).toHaveAttribute('aria-invalid', 'true');
        const geometry = await page.evaluate(() => {
            /** Reads the bounding rectangle independently of styling classes. */
            const bounds = (
                element: Element,
            ): {
                left: number;
                right: number;
                top: number;
                bottom: number;
                width: number;
                height: number;
            } => {
                const rect = element.getBoundingClientRect();
                return {
                    left: rect.left,
                    right: rect.right,
                    top: rect.top,
                    bottom: rect.bottom,
                    width: rect.width,
                    height: rect.height,
                };
            };
            return {
                pageWidth: document.documentElement.clientWidth,
                scrollWidth: document.documentElement.scrollWidth,
                controls: ['number-composed', 'number-readonly', 'number-reactive'].map((id) => {
                    const input = document.getElementById(id);
                    const group = input?.closest('[data-slot="input-group"]');
                    if (!input || !group) throw new Error(`Missing NumberField ${id}`);
                    return {
                        id,
                        group: bounds(group),
                        input: bounds(input),
                        buttons: Array.from(group.querySelectorAll('button'), bounds),
                    };
                }),
            };
        });
        expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.pageWidth);
        const reference = geometry.controls[0];
        if (!reference) throw new Error('Reference control missing');
        for (const control of geometry.controls) {
            expect(Math.abs(control.group.width - reference.group.width)).toBeLessThanOrEqual(1);
            expect(Math.abs(control.group.height - reference.group.height)).toBeLessThanOrEqual(1);
            expect(control.group.height).toBeGreaterThanOrEqual(32);
            expect(control.input.left).toBeGreaterThanOrEqual(control.group.left);
            expect(control.input.right).toBeLessThanOrEqual(control.group.right);
            for (const button of control.buttons) {
                expect(button.left).toBeGreaterThanOrEqual(control.group.left);
                expect(button.right).toBeLessThanOrEqual(control.group.right);
                expect(button.top).toBeGreaterThanOrEqual(control.group.top);
                expect(button.bottom).toBeLessThanOrEqual(control.group.bottom);
            }
        }
        await page.screenshot({
            path: testInfo.outputPath('number-field-layout.png'),
            fullPage: true,
        });
    });
}
