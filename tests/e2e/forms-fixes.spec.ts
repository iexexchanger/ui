import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

for (const scheme of ['light', 'dark'] as const) {
    for (const direction of ['ltr', 'rtl'] as const) {
        test(`DatePicker keeps its clear button inside a narrow field in ${scheme}/${direction}`, async ({
            page,
        }) => {
            await page.setViewportSize({ width: 390, height: 844 });
            await page.goto('/forms-fixes');
            await assertFixtureBuild(page);
            await page.evaluate(
                ({ dark, dir }) => {
                    document.documentElement.classList.toggle('dark', dark);
                    document.documentElement.dir = dir;
                },
                { dark: scheme === 'dark', dir: direction },
            );
            const picker = page.locator('[data-clearable-date]');
            const clear = picker.getByRole('button', { name: 'Очистить дату' });
            await expect(clear).toBeVisible();
            const bounds = await picker.evaluate((element) => {
                const button = element.querySelector('button[aria-label="Очистить дату"]');
                if (!button) throw new Error('Clear button not found.');
                const field = element.getBoundingClientRect();
                const action = button.getBoundingClientRect();
                return {
                    left: field.left,
                    right: field.right,
                    clearLeft: action.left,
                    clearRight: action.right,
                };
            });
            expect(bounds.clearLeft).toBeGreaterThanOrEqual(bounds.left - 1);
            expect(bounds.clearRight).toBeLessThanOrEqual(bounds.right + 1);
            await clear.click();
            await expect(page.locator('[data-cleared-date]')).toHaveText('empty');
        });
    }
}

test('Signal Forms submit nine control types under their field names', async ({ page }) => {
    await page.goto('/forms-fixes');
    await assertFixtureBuild(page);
    await page.getByRole('button', { name: 'Сериализовать поля' }).click();
    await expect(page.locator('[data-native-entries]')).toHaveText(
        JSON.stringify([
            ['native.combo', 'a'],
            ['native.otp', '123456'],
            ['native.password', 'secret'],
            ['native.checkbox', 'on'],
            ['native.switch', 'on'],
            ['native.radio', 'b'],
            ['native.date', '2026-10-12'],
            ['native.calendar', '2026-10-12'],
            ['native.range', '2026-10-12'],
            ['native.range', '2026-10-14'],
        ]),
    );
});

test('a preselected Signal Forms radio submits the field value after native reset', async ({ page }) => {
    await page.goto('/forms-fixes');
    await assertFixtureBuild(page);
    const form = page.locator('[data-signal-native-form]');
    const first = form.locator('input[name="native.radio"][value="a"]');
    const second = form.locator('input[name="native.radio"][value="b"]');
    await expect(second).toBeChecked();
    await expect(first).not.toBeChecked();
    await second.focus();
    await second.press('ArrowLeft');
    await expect(first).toBeFocused();
    await expect(first).toBeChecked();
    await expect(second).not.toBeChecked();
    // Native reset applies the original default synchronously. Without a form reset
    // handler the Signal Forms model keeps the user's choice and restores it on render.
    const nativeDefault = await form.evaluate((element) => {
        if (!(element instanceof HTMLFormElement)) throw new Error('Expected a form.');
        element.reset();
        return new FormData(element).get('native.radio');
    });
    expect(nativeDefault).toBe('b');
    await expect(first).toBeChecked();
    await expect(second).not.toBeChecked();
    await form.getByRole('button', { name: 'Сериализовать поля' }).click();
    await expect(form.locator('[data-native-entries]')).toContainText('["native.radio","a"]');
});

for (const { name, role, accessibleName } of [
    { name: 'Портал выбора', role: 'button', accessibleName: 'Портал выбора Первый' },
    { name: 'Портал даты', role: 'button', accessibleName: 'Портал даты 12 окт. 2026 г.' },
    { name: 'Портал Select', role: 'combobox', accessibleName: 'Портал Select' },
] as const) {
    test(`disabling a native fieldset closes an open ${name}`, async ({ page }) => {
        await page.goto('/forms-fixes');
        await assertFixtureBuild(page);
        const trigger = page.getByRole(role, { name: accessibleName, exact: true });
        await trigger.click();
        await expect(trigger).toHaveAttribute('aria-expanded', 'true');
        await page.locator('[data-fieldset-fields]').evaluate((element) => {
            if (!(element instanceof HTMLFieldSetElement)) throw new Error('Fieldset not found.');
            element.disabled = true;
        });
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await expect(trigger).toBeDisabled();
        await expect(page.locator('[data-fieldset-combo]')).toHaveText('a');
        await expect(page.locator('[data-fieldset-select]')).toHaveText('a');
        await expect(page.locator('[data-fieldset-date]')).toHaveText('2026-10-12');
        await page.locator('[data-fieldset-fields]').evaluate((element) => {
            if (element instanceof HTMLFieldSetElement) element.disabled = false;
        });
        await expect(trigger).toBeEnabled();
        await trigger.click();
        await expect(trigger).toHaveAttribute('aria-expanded', 'true');
        if (name === 'Портал Select') {
            await page.getByRole('option', { name: 'Второй Select', exact: true }).click();
            await expect(page.locator('[data-fieldset-select]')).toHaveText('b');
        }
    });
}

test('Select stays enabled in the first legend of a disabled fieldset', async ({ page }) => {
    await page.goto('/forms-fixes');
    await assertFixtureBuild(page);
    const trigger = page.getByRole('combobox', { name: 'Select первого legend', exact: true });
    const fieldset = page.locator('[data-legend-fields]');
    // Playwright 1.64 excludes FIELDSET from the native controls recognized by toBeDisabled. Check
    // the container’s DOM state directly and keep the child Select assertion.
    await expect(fieldset).toHaveJSProperty('disabled', true);
    expect(
        await fieldset.evaluate(
            (element) => element instanceof HTMLFieldSetElement && element.matches(':disabled'),
        ),
    ).toBe(true);
    await expect(trigger).toBeEnabled();
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('option', { name: 'Второй Select', exact: true }).click();
    await expect(page.locator('[data-legend-value]')).toHaveText('b');
});
