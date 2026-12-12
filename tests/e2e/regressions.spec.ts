import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const browserErrors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
    const errors: string[] = [];
    browserErrors.set(page, errors);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto('/regressions');
    await expect(page.getByRole('heading', { name: 'Регрессии UI', exact: true })).toBeVisible();
});

test.afterEach(async ({ page }) => {
    expect(browserErrors.get(page)).toEqual([]);
});

test('Stepper preserves existing steps during insertion and simultaneous renumbering', async ({
    page,
}) => {
    const stepper = page.locator('#dynamic-stepper');
    const original = stepper.getByRole('button', { name: 'Шаг A', exact: true });
    await original.evaluate((element) => Reflect.set(window, '__iexOriginalStep', element));
    await page.getByRole('button', { name: 'Вставить шаг', exact: true }).click();
    await expect(stepper.getByRole('button')).toHaveCount(4);
    expect(
        await original.evaluate((element) => Reflect.get(window, '__iexOriginalStep') === element),
    ).toBe(true);
    await original.click();
    await expect(page.locator('#stepper-value')).toHaveText('2');
    await expect(original).toHaveAttribute('aria-current', 'step');
    await original.press('Home');
    await expect(stepper.getByRole('button', { name: 'Новый шаг', exact: true })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(original).toBeFocused();
});

test('RadioGroup combines dynamic ARIA descriptions with form help text', async ({ page }) => {
    const group = page.getByRole('radiogroup', { name: 'Описанный тариф', exact: true });
    await expect(group).toHaveAccessibleDescription(/Собственная подсказка.*Подсказка формы/);
    await expect(group.getByRole('radio')).toHaveAccessibleDescription(
        /Собственная подсказка.*Подсказка формы/,
    );
    await page.getByRole('button', { name: 'Обновить описание группы', exact: true }).click();
    await expect(group).toHaveAccessibleDescription(/Обновлённая подсказка.*Подсказка формы/);
    await page.getByRole('button', { name: 'Удалить собственное описание', exact: true }).click();
    await expect(group).toHaveAccessibleDescription('Подсказка формы');
    await expect(group.getByRole('radio')).toHaveAccessibleDescription('Подсказка формы');
});

for (const theme of ['light', 'dark']) {
    test(`CascadeSelect escapes a clipping card and retains selection in ${theme}`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(
            (dark) => document.documentElement.classList.toggle('dark', dark),
            theme === 'dark',
        );
        const trigger = page.locator('#cascade-clip button[aria-controls]');
        await trigger.click();
        const panelId = await trigger.getAttribute('aria-controls');
        if (!panelId) throw new Error('The trigger must reference its panel.');
        const panel = page.locator(`[id="${panelId}"]`);
        await expect(panel).toBeVisible();
        await expect(panel).toHaveAccessibleName('Выбор страны');
        await expect
            .poll(() =>
                panel.evaluate((element) => {
                    const bounds = element.getBoundingClientRect();
                    const clip = document.getElementById('cascade-clip');
                    const y = Math.min(bounds.bottom - 8, window.innerHeight - 8);
                    const hit = document.elementFromPoint(bounds.left + bounds.width / 2, y);
                    return (
                        element.closest('.cdk-overlay-container') !== null &&
                        clip?.contains(element) === false &&
                        bounds.width > 0 &&
                        bounds.left >= 0 &&
                        bounds.right <= window.innerWidth &&
                        bounds.top >= 0 &&
                        bounds.bottom <= window.innerHeight &&
                        hit !== null &&
                        element.contains(hit)
                    );
                }),
            )
            .toBe(true);
        await info.attach(`cascade-${theme}`, {
            body: await panel.screenshot(),
            contentType: 'image/png',
        });
        await panel.getByRole('option', { name: 'Страна 8' }).click();
        await panel.getByRole('option', { name: 'Город 8' }).click();
        await expect(panel).toBeHidden();
        await expect(trigger).toContainText('Страна 8 — Город 8');
        await expect(trigger).toBeFocused();
    });
}

test('Tab navigation from CascadeSelect reaches the next page field and returns to the trigger', async ({
    page,
}) => {
    const trigger = page.locator('#cascade-clip button[aria-controls]');
    await trigger.click();
    const panel = page.locator('.ui-cascade-panel');
    await panel.getByRole('option', { name: 'Страна 1' }).focus();
    await page.keyboard.press('Tab');
    // The next field is in the added mobile selection section. Leaving the portal must follow the
    // form’s actual tab order.
    await expect(page.locator('#cascade-mobile-size button[aria-controls]')).toBeFocused();
    await expect(panel).toBeHidden();

    await trigger.click();
    await panel.getByRole('button', { name: 'Закрыть', exact: true }).focus();
    await page.keyboard.press('Shift+Tab');
    await expect(trigger).toBeFocused();
    await expect(panel).toBeHidden();
});

test('scrolling a regular ancestor moves the panel with its anchor', async ({ page }) => {
    const trigger = page.getByRole('button', { name: 'Прокручиваемый якорь', exact: true });
    await trigger.hover();
    const panel = page.locator('.ui-hover-card-content');
    await expect(panel).toBeVisible();
    await expect
        .poll(() =>
            panel.evaluate((element) =>
                element.getAnimations().every((animation) => animation.playState === 'finished'),
            ),
        )
        .toBe(true);
    const gapBefore = await anchorGap(page);
    await page.locator('#anchor-scroll').evaluate((element) => {
        element.scrollTop = 50;
    });
    await expect
        .poll(async () => Math.abs((await anchorGap(page)) - gapBefore))
        .toBeLessThanOrEqual(2);
});

test('native disabled and required states affect the DOM, FormData, and validity', async ({ page }) => {
    const field = page.getByRole('textbox', { name: 'Обязательное поле', exact: true });
    await expect(field).toBeDisabled();
    await expect(field).toHaveJSProperty('required', true);
    expect(
        await page
            .locator('#constraints-form')
            .evaluate((element) =>
                element instanceof HTMLFormElement ? new FormData(element).has('required') : true,
            ),
    ).toBe(false);
    await page.getByRole('button', { name: 'Разблокировать поле', exact: true }).click();
    await expect(field).toBeEnabled();
    expect(
        await page
            .locator('#constraints-form')
            .evaluate((element) => element instanceof HTMLFormElement && element.checkValidity()),
    ).toBe(false);
});

test('native reset keeps text, Select, and Combobox values in sync', async ({ page }) => {
    const text = page.getByRole('textbox', { name: 'Сбрасываемый текст', exact: true });
    await text.fill('Изменённый текст');
    await page.getByRole('button', { name: 'Сбросить поля', exact: true }).click();
    await expect(text).toHaveValue('');
    await expect(page.locator('#text-model')).toHaveText('');
    await expect(
        page.getByRole('combobox', { name: 'Сбрасываемый Combobox', exact: true }),
    ).toHaveValue('Первый');
    await expect(page.locator('#reset-form')).toHaveJSProperty('noValidate', false);
    expect(
        await page.locator('#reset-form').evaluate((element) => {
            if (!(element instanceof HTMLFormElement)) throw new Error('Expected a native form.');
            return { valid: element.checkValidity(), entries: [...new FormData(element)] };
        }),
    ).toEqual({
        valid: true,
        entries: [
            ['text', ''],
            ['selection', 'a'],
            ['combination', 'a'],
        ],
    });
});

test('canceling a trusted reset on an ancestor preserves text, Select, and Combobox values', async ({ page }) => {
    const text = page.getByRole('textbox', { name: 'Отменяемый текст', exact: true });
    await text.fill('Сохранить текст');
    await page.getByRole('combobox', { name: 'Отменяемый Select', exact: true }).click();
    await page
        .locator('[data-slot="select-content"][data-state="open"]')
        .getByRole('option', { name: 'Второй', exact: true })
        .click();
    const combination = page.getByRole('combobox', { name: 'Отменяемый Combobox', exact: true });
    await combination.click();
    // The old panel may still be animating out. Choose the option in the open Combobox that the
    // user sees.
    await page
        .locator('[data-slot="combobox-content"][data-state="open"]')
        .getByRole('option', { name: 'Второй', exact: true })
        .click();
    await page.getByRole('button', { name: 'Запретить сброс', exact: true }).click();
    await page.getByRole('button', { name: 'Сбросить автономные поля', exact: true }).click();
    await expect(text).toHaveValue('Сохранить текст');
    await expect(combination).toHaveValue('Второй');
    expect(
        await page.locator('#cancel-reset-form').evaluate((element) => {
            if (!(element instanceof HTMLFormElement)) throw new Error('Expected a native form.');
            return [...new FormData(element)];
        }),
    ).toEqual([
        ['text', 'Сохранить текст'],
        ['selection', 'b'],
        ['combination', 'b'],
    ]);
});

test('Textarea supports Signal Forms, silent setValue, and native height reset', async ({
    page,
}) => {
    const signalTextarea = page.getByRole('textbox', { name: 'Signal textarea', exact: true });
    await expect(signalTextarea).toHaveValue('Текст Signal Forms');
    await signalTextarea.fill('Изменённое Signal Forms значение');
    const textarea = page.locator('#silent-textarea');
    const initialHeight = await textarea.evaluate(
        (element) => element.getBoundingClientRect().height,
    );
    await page.getByRole('button', { name: 'Изменить без событий', exact: true }).click();
    await expect
        .poll(() => textarea.evaluate((element) => element.getBoundingClientRect().height))
        .toBeGreaterThan(initialHeight * 2);
    expect(
        await textarea.evaluate((element) => element.clientHeight >= element.scrollHeight - 2),
    ).toBe(true);
    await page.getByRole('button', { name: 'Сбросить высоту', exact: true }).click();
    await expect
        .poll(() => textarea.evaluate((element) => element.getBoundingClientRect().height))
        .toBeLessThanOrEqual(initialHeight + 2);
});

test('Textarea recalculates height after a browser reset without Angular Forms', async ({
    page,
}) => {
    const textarea = page.getByRole('textbox', { name: 'Нативная Textarea', exact: true });
    const initialHeight = await textarea.evaluate(
        (element) => element.getBoundingClientRect().height,
    );
    await textarea.fill(Array.from({ length: 30 }, (_, index) => `Строка ${index + 1}`).join('\n'));
    await expect
        .poll(() => textarea.evaluate((element) => element.getBoundingClientRect().height))
        .toBeGreaterThan(initialHeight * 2);
    await page.getByRole('button', { name: 'Сбросить нативную Textarea', exact: true }).click();
    await expect(textarea).toHaveValue('');
    await expect
        .poll(() => textarea.evaluate((element) => element.getBoundingClientRect().height))
        .toBeLessThanOrEqual(initialHeight + 2);
});

test('DatePicker reports timeStep violations to the outer native form', async ({ page }) => {
    await page.locator('#time-form button[uiPopoverTrigger]').click();
    const time = page.locator('input[type="time"]');
    await time.fill('14:07');
    await expect.poll(() => timeFormValidity(page)).toBe(false);
    await time.fill('14:15');
    await expect.poll(() => timeFormValidity(page)).toBe(true);
    expect(
        await page
            .locator('#time-form')
            .evaluate((element) =>
                element instanceof HTMLFormElement ? new FormData(element).get('time') : null,
            ),
    ).toBe('14:15');
});

test('RadioGroup arrow navigation skips options hidden by CSS', async ({ page }) => {
    const first = page.getByRole('radio', { name: 'Вариант A', exact: true });
    await first.focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('radio', { name: 'Вариант C', exact: true })).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Вариант C', exact: true })).toBeFocused();
    await expect(page.locator('#radio-model')).toHaveText('c');
});

test('DatePicker rejects an extra millisecond with a daily step', async ({ page }) => {
    await page.getByRole('button', { name: 'Проверить миллисекунды', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Выберите время с допустимым шагом');
    expect(await timeFormValidity(page)).toBe(false);
    expect(
        await page.locator('#time-form').evaluate((element) => {
            if (!(element instanceof HTMLFormElement)) throw new Error('Expected a native form.');
            return new FormData(element).has('time');
        }),
    ).toBe(false);
});

test('Escape in a notification leaves the nested Popover and Drawer open', async ({ page }) => {
    await page.getByRole('button', { name: 'Открыть Drawer', exact: true }).click();
    const drawer = page.getByRole('dialog', { name: 'Проверка Drawer', exact: true });
    await drawer.getByRole('button', { name: 'Показать уведомление', exact: true }).click();
    await drawer.getByRole('button', { name: 'Вложенный Popover Drawer', exact: true }).click();
    const popup = page.getByRole('dialog', { name: 'Вложенный Popover Drawer', exact: true });
    await expect(popup).toBeVisible();
    await popup.getByRole('textbox').focus();
    await page.keyboard.press('F6');
    const notification = page
        .locator('[data-ui-toast-item]')
        .filter({ hasText: 'Результат операции' });
    await expect(notification).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(notification).toBeHidden();
    await expect(popup).toBeVisible();
    await expect(drawer).toBeVisible();
});

test('a modal Drawer keeps the global notification accessible and actionable', async ({
    page,
}) => {
    await page.getByRole('button', { name: 'Открыть Drawer', exact: true }).click();
    const drawer = page.getByRole('dialog', { name: 'Проверка Drawer', exact: true });
    await expect(drawer).toBeVisible();
    await drawer.getByRole('button', { name: 'Показать уведомление', exact: true }).click();
    const notification = page.getByRole('status').filter({ hasText: 'Результат операции' });
    await expect(notification).toBeVisible();
    expect(await notification.ariaSnapshot()).toContain('Результат операции');
    expect(
        await page
            .locator('#drawer-background')
            .evaluate((element) => element.closest('[inert]') !== null),
    ).toBe(true);
    await page.getByRole('button', { name: 'Подтвердить уведомление', exact: true }).click();
    await expect(drawer.locator('#toast-action')).toHaveText('true');
    await expect(drawer).toBeVisible();
    await drawer
        .getByRole('textbox', { name: 'Текст Drawer', exact: true })
        .dispatchEvent('keydown', { key: 'Escape', isComposing: true });
    await expect(drawer).toBeVisible();
});

/**
 * Measures the gap between the anchor and panel DOMRects once animation finishes.
 *
 * @param page A page with HoverCard open inside a regular overflow container.
 * @returns Vertical gap in CSS pixels.
 */
async function anchorGap(page: Page): Promise<number> {
    return page.evaluate(() => {
        const trigger = document.querySelector('[uiHoverCardTrigger]');
        const panel = document.querySelector('.ui-hover-card-content');
        if (!trigger || !panel) throw new Error('An anchor and an open panel are required for measurement.');
        return panel.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom;
    });
}

/**
 * Checks the outer HTML form independently of the time input in the detached portal.
 *
 * @param page A DatePicker page with a named time field and a configured step.
 * @returns Whether the current time passes native validation on the outer form.
 */
async function timeFormValidity(page: Page): Promise<boolean> {
    return page
        .locator('#time-form')
        .evaluate((element) => element instanceof HTMLFormElement && element.checkValidity());
}
