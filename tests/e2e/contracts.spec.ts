import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/** Wait for a user action to confirm hydration, then inspect the accessible DOM. */
async function openContracts(page: Page): Promise<void> {
    await page.goto('/contracts');
    await expect(page.getByRole('heading', { name: 'Контракты компонентов' })).toBeVisible();
    await assertFixtureBuild(page);
}

async function expectPopupTarget(page: Page, trigger: Locator): Promise<void> {
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const target = await trigger.getAttribute('aria-controls');
    expect(target).toBeTruthy();
    await expect(page.locator(`[id="${target}"]`)).toHaveCount(1);
    await expect(page.locator(`[id="${target}"]`)).toBeVisible();
}

test.beforeEach(async ({ page }) => openContracts(page));

test('Signal Forms mark fields as touched on blur and clear their state on reset', async ({
    page,
}) => {
    const input = page.getByRole('textbox', { name: 'Имя клиента' });
    await expect(page.getByRole('status', { name: 'Signal touched' })).toHaveText('false');
    await input.focus();
    await input.press('Tab');
    await expect(page.getByRole('status', { name: 'Signal touched' })).toHaveText('true');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await input.fill('Клиент');
    await expect(page.getByRole('status', { name: 'Signal model' })).toHaveText('Клиент');
    await page.getByRole('button', { name: 'Сбросить signal форму' }).click();
    await expect(input).toHaveValue('');
    await expect(page.getByRole('status', { name: 'Signal touched' })).toHaveText('false');
    await expect(input).not.toHaveAttribute('aria-invalid', 'true');
});

test('native FormData contains the expected values and form reset synchronizes CVA', async ({
    page,
}) => {
    await page.getByLabel('Нативная дата', { exact: true }).fill('2026-12-24');
    await page.getByRole('checkbox', { name: 'Согласие' }).check();
    await page.getByRole('switch', { name: 'Уведомления' }).click();
    const currency = page.getByRole('combobox', { name: 'Валюта', exact: true });
    await currency.click();
    await page.getByRole('option', { name: 'Евро', exact: true }).click();
    const country = page.getByRole('combobox', { name: 'Страна' });
    await country.fill('Россия');
    await page.getByRole('option', { name: 'Россия', exact: true }).click();
    const booking = page.getByRole('textbox', { name: 'Дата бронирования' });
    await booking.fill('2026-12-25');
    await booking.press('Tab');
    await expect(page.getByRole('status', { name: 'Дата model', exact: true })).toHaveText(
        '2026-12-25',
    );
    await page.getByRole('button', { name: 'Отправить форму' }).click();
    await expect(page.getByRole('status', { name: 'FormData' })).toHaveText(/^\[/);
    const result = JSON.parse(await page.getByRole('status', { name: 'FormData' }).innerText()) as [
        string,
        string,
    ][];
    expect(result).toEqual(
        expect.arrayContaining([
            ['native-date', '2026-12-24'],
            ['consent', 'yes'],
            ['alerts', 'yes'],
            ['currency', 'eur'],
            ['country', 'ru'],
            ['booking', '2026-12-25'],
        ]),
    );
    await page.getByRole('button', { name: 'Нативный сброс' }).click();
    await expect(page.getByLabel('Нативная дата', { exact: true })).toHaveValue('2026-10-13');
    await expect(page.getByRole('checkbox', { name: 'Согласие' })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Уведомления' })).not.toBeChecked();
    await expect(page.getByRole('status', { name: 'Reactive touched' })).toHaveText('false');
    await expect(country).toHaveValue('');
    await expect(booking).toHaveValue('');
    await expect(currency).toHaveText('Выбрать валюту');
    await page.getByRole('button', { name: 'Отправить форму' }).click();
    // The submit event ends before Angular renders again. Wait for the new FormData so a stale
    // result cannot falsely indicate a CVA reset failure.
    await expect(page.getByRole('status', { name: 'FormData' })).toHaveText(
        JSON.stringify([['native-date', '2026-10-13']]),
    );
    const afterReset = JSON.parse(
        await page.getByRole('status', { name: 'FormData' }).innerText(),
    ) as [string, string][];
    expect(
        afterReset.filter(([name]) => ['country', 'currency', 'booking'].includes(name)),
    ).toEqual([]);
});

test('invalid DatePicker text prevents submission of the previously confirmed date', async ({
    page,
}) => {
    const input = page.getByRole('textbox', { name: 'Дата бронирования', exact: true });
    await input.fill('2026-12-25');
    await input.press('Tab');
    await expect(page.getByRole('status', { name: 'Дата model', exact: true })).toHaveText(
        '2026-12-25',
    );
    await input.fill('не является датой');
    await input.press('Tab');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(await input.evaluate((element: HTMLInputElement) => element.validity.valid)).toBe(false);
    await page.getByRole('button', { name: 'Отправить форму' }).click();
    await expect(page.getByRole('status', { name: 'FormData' })).toHaveText(
        JSON.stringify([['native-date', '2026-10-13']]),
    );
    const entries = JSON.parse(
        await page.getByRole('status', { name: 'FormData' }).innerText(),
    ) as [string, string][];
    expect(entries.filter(([name]) => name === 'booking')).toEqual([]);
});

test('DatePicker with updateOn blur commits an asynchronous parse after a single blur', async ({
    page,
}) => {
    const input = page.getByRole('textbox', { name: 'Дата по blur', exact: true });
    await input.fill('05.10.2026');
    await expect(page.getByRole('status', { name: 'Дата по blur model', exact: true })).toHaveText(
        '2026-10-01',
    );
    await page.getByRole('button', { name: 'Вне даты по blur', exact: true }).click();
    await expect(page.getByRole('status', { name: 'Дата по blur model', exact: true })).toHaveText(
        '2026-10-05',
    );
});

test('a portaled dialog escapes a transformed ancestor and respects Escape cancellation and nested focus', async ({
    page,
}) => {
    const trigger = page.getByRole('button', { name: 'Открыть диалог', exact: true });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Проверочный диалог' });
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((node) => node.closest('verification-contracts') === null)).toBe(
        true,
    );
    const cancelled = page.getByRole('textbox', { name: 'Отменённый Escape' });
    await cancelled.focus();
    await cancelled.press('Escape');
    await expect(dialog).toBeVisible();
    const childTrigger = page.getByRole('button', { name: 'Вложенная панель', exact: true });
    await childTrigger.click();
    await expectPopupTarget(page, childTrigger);
    await page.getByRole('button', { name: 'Действие вложенной панели' }).press('Escape');
    await expect(page.getByRole('button', { name: 'Действие вложенной панели' })).not.toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(childTrigger).toBeFocused();
    await childTrigger.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(page.locator('[inert]')).toHaveCount(0);
});

test('Select keeps focus on its trigger and delays updateOn blur until focus leaves', async ({
    page,
}) => {
    const trigger = page.getByRole('combobox', { name: 'Валюта по blur', exact: true });
    await trigger.click();
    await page.getByRole('option', { name: 'Евро по blur', exact: true }).click();
    await expect(trigger).toBeFocused();
    await expect(page.getByRole('status', { name: 'Blur value' })).toHaveText('пусто');
    await expect(page.getByRole('status', { name: 'Blur touched' })).toHaveText('false');
    await page.getByRole('button', { name: 'Вне выбора по blur' }).click();
    await expect(page.getByRole('status', { name: 'Blur value' })).toHaveText('eur');
    await expect(page.getByRole('status', { name: 'Blur touched' })).toHaveText('true');
});

test('the native date input rejects invalid dates and excludes invalid text from submission', async ({
    page,
}) => {
    const input = page.getByLabel('Нативная дата', { exact: true });
    // The native setter exercises the browser’s date input independently of the component’s
    // JavaScript parser.
    await input.evaluate((element: HTMLInputElement) => {
        element.value = '2026-02-31';
        element.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(input).toHaveValue('');
    await expect(page.getByRole('status', { name: 'Нативная дата model' })).toHaveText('');
    expect(await input.evaluate((element: HTMLInputElement) => element.validity.valueMissing)).toBe(
        true,
    );
});

test('popup IDs are unique and aria-controls points to the mounted listbox', async ({ page }) => {
    for (const name of ['Валюта', 'Страна']) {
        const trigger = page.getByRole('combobox', {
            name,
            exact: true,
        });
        await expect(trigger).not.toHaveAttribute('aria-controls', /.+/);
        await trigger.click();
        await expectPopupTarget(page, trigger);
        await page.keyboard.press('Escape');
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await expect(trigger).not.toHaveAttribute('aria-controls', /.+/);
    }
    const duplicates = await page.evaluate(() => {
        const ids = Array.from(document.querySelectorAll('[id]'))
            .map((node) => node.id)
            .filter(Boolean);
        return ids.filter((id, index) => ids.indexOf(id) !== index);
    });
    expect(duplicates).toEqual([]);
});

test('the RTL scrollbar moves the viewport on wheel input and thumb drag', async ({ page }) => {
    const viewport = page.getByRole('region', { name: 'RTL таблица' });
    await viewport.scrollIntoViewIfNeeded();
    await expect
        .poll(() => viewport.evaluate((node) => node.scrollWidth > node.clientWidth))
        .toBe(true);
    const initial = await viewport.evaluate((node) => node.scrollLeft);
    await viewport.hover();
    await page.mouse.wheel(-350, 140);
    await expect.poll(() => viewport.evaluate((node) => node.scrollLeft)).not.toBe(initial);
    await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
    const horizontal = page.locator('ui-scroll-area-thumb[data-orientation="horizontal"]');
    const thumb = await horizontal.boundingBox();
    expect(thumb).not.toBeNull();
    if (!thumb) throw new Error('RTL scrollbar thumb not found.');
    const beforeDrag = await viewport.evaluate((node) => node.scrollLeft);
    await page.mouse.move(thumb.x + thumb.width / 2, thumb.y + thumb.height / 2);
    await page.mouse.down();
    await page.mouse.move(thumb.x + thumb.width / 2 - 55, thumb.y + thumb.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => viewport.evaluate((node) => node.scrollLeft)).not.toBe(beforeDrag);
});

/**
 * A resize can remove the focused option before the first adaptive drawer finishes loading.
 * Hold the deferred code until the keyboard action has closed the pending presentation.
 */
test('Escape cancels a picker while its first drawer is loading', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 700 });
    const trigger = page.getByRole('combobox', { name: 'Валюта', exact: true });
    await trigger.click();
    await expect(page.getByRole('option', { name: 'Доллар' })).toBeFocused();

    let release: () => void = () => {};
    const ready = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route('**/*.js*', async (route) => {
        await ready;
        await route.continue();
    });
    try {
        await page.setViewportSize({ width: 375, height: 600 });
        await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await page.locator('body').dispatchEvent('keydown', { key: 'Escape', isComposing: true });
        await expect(trigger).toHaveAttribute('aria-expanded', 'true');
        await page.keyboard.press('Escape');
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await expect(trigger).toBeFocused();
    } finally {
        release();
    }

    await trigger.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(trigger).toBeFocused();
});

/**
 * Measure the new presentation after rotation. The old connected node can briefly have an
 * empty rectangle while the modal takes ownership of the same options.
 */
test('the open popup stays inside the window after a viewport resize', async ({ page }) => {
    for (const [name, role, slot] of [
        ['Валюта', 'combobox', 'select-content'],
        ['Страна', 'combobox', 'combobox-content'],
    ] as const) {
        await page.setViewportSize({ width: 800, height: 700 });
        const trigger = page.getByRole(role, { name, exact: true });
        await trigger.click();
        const panel = page.locator(`div[data-slot="${slot}"]`);
        await expect(panel).toBeVisible();
        await page.setViewportSize({ width: 375, height: 600 });
        await expect(page.getByRole('dialog').locator(panel)).toBeVisible();
        await expect
            .poll(() =>
                panel.evaluate((node) => {
                    const rectangle = node.getBoundingClientRect();
                    return (
                        rectangle.width > 0 &&
                        rectangle.height > 0 &&
                        rectangle.left >= 0 &&
                        rectangle.right <= document.documentElement.clientWidth + 1 &&
                        rectangle.top >= 0 &&
                        rectangle.bottom <= window.innerHeight + 1
                    );
                }),
            )
            .toBe(true);
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    }
});

test('OTP supports paste, selection, editing, and autofill events', async ({ page }) => {
    const otp = page.getByRole('textbox', { name: 'Код подтверждения' });
    await page.locator('ui-input-otp-slot').first().click();
    await expect(otp).toBeFocused();
    await page.keyboard.type('123456');
    await expect(page.getByRole('status', { name: 'OTP model' })).toHaveText('123456');
    await otp.evaluate((element: HTMLInputElement) => element.setSelectionRange(2, 4));
    await page.keyboard.type('98');
    await expect(page.getByRole('status', { name: 'OTP model' })).toHaveText('129856');
    // Headless browsers cannot drive OS or SMS autofill. Reproduce the input event it dispatches.
    await otp.evaluate((element: HTMLInputElement) => {
        element.value = '654321';
        element.dispatchEvent(
            new InputEvent('input', {
                bubbles: true,
                inputType: 'insertReplacementText',
                data: '654321',
            }),
        );
    });
    await expect(page.getByRole('status', { name: 'OTP model' })).toHaveText('654321');
    // Copy through the public Clipboard API and paste with the browser’s keyboard shortcut.
    await page.getByRole('button', { name: 'Скопировать OTP', exact: true }).click();
    await expect(page.getByRole('button', { name: 'OTP скопирован', exact: true })).toBeVisible();
    await otp.evaluate((element: HTMLInputElement) => {
        element.focus();
        element.setSelectionRange(0, 6);
    });
    await page.keyboard.press('ControlOrMeta+V');
    await expect(page.getByRole('status', { name: 'OTP model' })).toHaveText('123456');
    await expect(otp).toHaveAttribute('autocomplete', 'one-time-code');
});

test('Clipboard writes the test text through the browser API', async ({
    page,
    context,
    browserName,
}) => {
    if (browserName === 'chromium')
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Скопировать контрольный текст' }).click();
    await expect(page.getByRole('button', { name: 'Скопировано', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Скопировано', exact: true })).toHaveCSS(
        'color',
        'rgb(128, 0, 128)',
    );
    if (browserName === 'chromium') {
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
            'iex-ui-browser-check',
        );
    }
});

/**
 * A Combobox action shares the field's density. Plain buttons in the fixture have
 * different padding, which would crowd the icon or stretch the entire field.
 */
test('Combobox actions keep their inset at every theme density', async ({ page }) => {
    for (const density of ['default', 'compact', 'comfortable']) {
        const group = page.locator(`[data-ui-density="${density}"] ui-combobox ui-input-group`);
        const action = group.locator('[data-input-group-button]');
        const fieldBox = await group.boundingBox();
        const actionBox = await action.boundingBox();
        if (!fieldBox || !actionBox) {
            throw new Error(`The ${density} Combobox must show its trigger.`);
        }
        expect(actionBox.y - fieldBox.y).toBeCloseTo(4, 1);
        expect(fieldBox.y + fieldBox.height - actionBox.y - actionBox.height).toBeCloseTo(4, 1);
        await expect(action).toHaveCSS('padding-inline-start', '0px');
        await expect(action).toHaveCSS('padding-inline-end', '0px');
    }
});

/**
 * Check all the native controls before inspecting overrides so a theme change cannot
 * silently alter a neighboring field's size or success color.
 */
test('density changes layout and both the height override and success state honor the theme', async ({
    page,
}) => {
    for (const [density, buttonHeight, inputHeight] of [
        ['default', 32, 40],
        ['compact', 28, 36],
        ['comfortable', 44, 44],
    ] as const) {
        const button = page.getByRole('button', { name: `Кнопка ${density}`, exact: true });
        const input = page.getByRole('textbox', { name: `Поле ${density}`, exact: true });
        expect(await button.evaluate((node) => node.getBoundingClientRect().height)).toBe(
            buttonHeight,
        );
        expect(await input.evaluate((node) => node.getBoundingClientRect().height)).toBe(
            inputHeight,
        );
        expect(
            await page
                .getByRole('combobox', { name: `Select ${density}`, exact: true })
                .evaluate((node) => node.getBoundingClientRect().height),
        ).toBe(inputHeight);
        expect(
            await page
                .getByRole('combobox', { name: `Combobox ${density}`, exact: true })
                .evaluate(
                    (node) =>
                        node.closest('[data-slot="input-group"]')?.getBoundingClientRect().height,
                ),
        ).toBe(inputHeight);
    }
    expect(
        await page
            .getByRole('textbox', { name: 'Высота поля' })
            .evaluate((node) => node.getBoundingClientRect().height),
    ).toBe(52);
    await expect(page.locator('ui-progress [aria-hidden="true"]').last()).toHaveCSS(
        'background-color',
        'rgb(128, 0, 128)',
    );
});
