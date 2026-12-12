import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Serializes the HTML form, including hidden fields from UI controls.
 *
 * @param form A form with its current values rendered.
 * @returns Key-value pairs in stable DOM order.
 */
async function formEntries(form: Locator): Promise<readonly (readonly [string, string])[]> {
    return form.evaluate((element: HTMLFormElement) =>
        Array.from(
            new FormData(element).entries(),
            ([key, value]) => [key, String(value)] as const,
        ),
    );
}

for (const formId of ['native-reset-controls', 'native-reset-questionnaire']) {
    test(`canceling a trusted reset on an ancestor preserves the model and FormData for ${formId}`, async ({
        page,
    }) => {
        await page.goto('/native-reset');
        await assertFixtureBuild(page);
        const form = page.locator(`#${formId}`);
        const state = page.getByTestId('native-reset-state');
        await page.getByRole('button', { name: 'Изменить все значения', exact: true }).click();
        await expect(state).toContainText('changed-password');
        await page.getByRole('checkbox', { name: 'Отменять сброс на предке', exact: true }).check();
        const beforeState = await state.textContent();
        const beforeEntries = await formEntries(form);

        await form.getByRole('button', { name: /^Сбросить / }).click();

        // A separate UI event lets Angular render after reset so the test cannot read stale DOM
        // ahead of the zoneless scheduler.
        await page
            .getByRole('checkbox', { name: 'Отменять сброс на предке', exact: true })
            .uncheck();
        await expect(state).toHaveText(beforeState ?? '');
        expect(await formEntries(form)).toEqual(beforeEntries);
    });

    test(`an uncanceled trusted reset restores the initial values for ${formId}`, async ({
        page,
    }) => {
        await page.goto('/native-reset');
        await assertFixtureBuild(page);
        const form = page.locator(`#${formId}`);
        const initialEntries = await formEntries(form);
        await page.getByRole('button', { name: 'Изменить все значения', exact: true }).click();
        await expect.poll(() => formEntries(form)).not.toEqual(initialEntries);

        await form.getByRole('button', { name: /^Сбросить / }).click();

        await expect.poll(() => formEntries(form)).toEqual(initialEntries);
    });
}

test('standalone CVA and Signal Forms models survive the default action of a trusted reset', async ({
    page,
}) => {
    await page.goto('/native-reset');
    await assertFixtureBuild(page);
    const form = page.locator('#native-reset-angular-forms');
    await page.getByRole('button', { name: 'Изменить все значения', exact: true }).click();
    await expect(form.locator('input[name="cvaPassword"]')).toHaveValue('changed-password');
    await expect(form.getByLabel('Пароль Signal Forms', { exact: true })).toHaveValue(
        'changed-password',
    );
    const beforeEntries = await formEntries(form);

    await form.getByRole('button', { name: 'Сбросить Angular Forms', exact: true }).click();

    // These standalone controls have no FormGroupDirective. Native reset leaves their Angular
    // models intact and must bring the DOM back into sync.
    await expect.poll(() => formEntries(form)).toEqual(beforeEntries);
    await expect(form.locator('input[name="cvaPassword"]')).toHaveValue('changed-password');
    await expect(form.locator('input[name="cvaOtp"]')).toHaveValue('654321');
    await expect(form.getByLabel('Пароль Signal Forms', { exact: true })).toHaveValue(
        'changed-password',
    );
});

test('a trusted reset preserves standalone CVA and Signal Forms DOM after controls move to another form', async ({
    page,
}) => {
    await page.goto('/native-reset');
    await assertFixtureBuild(page);
    const original = page.locator('#native-reset-angular-forms');
    await page.getByRole('button', { name: 'Изменить все значения', exact: true }).click();
    await expect(original.locator('input[name="cvaPassword"]')).toHaveValue('changed-password');
    const beforeEntries = await formEntries(original);

    await original.evaluate((element) => {
        const destination = document.createElement('form');
        destination.id = 'native-reset-moved-controls';
        element.after(destination);
        for (const child of Array.from(element.children)) {
            if (child.tagName.startsWith('UI-')) {
                destination.appendChild(child);
            }
        }
        const reset = document.createElement('button');
        reset.type = 'reset';
        reset.textContent = 'Сбросить перенесённые контролы';
        destination.appendChild(reset);
    });
    const moved = page.locator('#native-reset-moved-controls');
    expect(await formEntries(moved)).toEqual(beforeEntries);

    await moved
        .getByRole('button', { name: 'Сбросить перенесённые контролы', exact: true })
        .click();

    await expect.poll(() => formEntries(moved)).toEqual(beforeEntries);
    await expect(moved.locator('input[name="cvaPassword"]')).toHaveValue('changed-password');
    await expect(moved.locator('input[name="cvaOtp"]')).toHaveValue('654321');
    await expect(moved.getByLabel('Пароль Signal Forms', { exact: true })).toHaveValue(
        'changed-password',
    );
});

test('a trusted reset on the new form restores standalone Select and Combobox controls after a move', async ({
    page,
}) => {
    await page.goto('/native-reset');
    await assertFixtureBuild(page);
    const original = page.locator('#native-reset-controls');
    const initialEntries = (await formEntries(original)).filter(
        ([key]) => key === 'selection' || key === 'combo',
    );
    expect(initialEntries).toHaveLength(2);
    await page.getByRole('button', { name: 'Изменить все значения', exact: true }).click();

    // Click dispatch ends before the deferred zoneless render. Verify the updated serialization
    // before moving controls so reset cannot run against stale DOM.
    await expect
        .poll(async () =>
            (await formEntries(original)).filter(([key]) => key === 'selection' || key === 'combo'),
        )
        .toEqual([
            ['selection', 'second'],
            ['combo', 'second'],
        ]);

    await original.evaluate((element) => {
        const destination = document.createElement('form');
        destination.id = 'native-reset-moved-selection';
        element.after(destination);
        for (const child of Array.from(element.children)) {
            if (child.matches('ui-select, ui-combobox')) {
                destination.appendChild(child);
            }
        }
        const reset = document.createElement('button');
        reset.type = 'reset';
        reset.textContent = 'Сбросить перенесённый выбор';
        destination.appendChild(reset);
    });
    const moved = page.locator('#native-reset-moved-selection');
    expect(await formEntries(moved)).not.toEqual(initialEntries);
    await expect(
        moved.getByRole('combobox', { name: 'Переносимый Combobox', exact: true }),
    ).toHaveValue('Второй');

    await moved.getByRole('button', { name: 'Сбросить перенесённый выбор', exact: true }).click();

    await expect.poll(() => formEntries(moved)).toEqual(initialEntries);
    await expect(
        moved.getByRole('combobox', { name: 'Переносимый Combobox', exact: true }),
    ).toHaveValue('Первый');
    await expect(page.getByTestId('native-reset-state')).toContainText('"selection":"first"');
    await expect(page.getByTestId('native-reset-state')).toContainText('"combo":"first"');
});
