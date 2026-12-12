import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/dialog-context');
    await expect(page.getByRole('heading', { name: 'Контекст диалогов' })).toBeVisible();
    await assertFixtureBuild(page);
});

test('a service-created Dialog inherits its owner’s local dependencies through ViewContainerRef', async ({ page }) => {
    await page.getByRole('button', { name: 'Проверить локальные зависимости' }).click();
    const dialog = page.getByRole('dialog', { name: 'Локальные зависимости' });

    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('status', { name: 'Область DI диалога' })).toHaveText(
        'Локальная область владельца',
    );
    await dialog.getByRole('button', { name: 'Закрыть окно зависимостей' }).click();
    await expect(dialog).not.toBeVisible();
});

test('closing the lower Dialog primitive preserves focus in the top window', async ({ page }) => {
    await page.getByRole('button', { name: 'Открыть нижнее окно' }).click();
    const lower = page.getByRole('dialog', { name: 'Нижнее окно', exact: true });
    await lower.getByRole('button', { name: 'Открыть верхнее окно' }).click();
    const upper = page.getByRole('dialog', { name: 'Верхнее окно', exact: true });
    const action = upper.getByRole('button', { name: 'Закрыть нижнее окно' });
    await expect(upper).toBeVisible();

    // Native Tab and Enter produce consistent keyboard focus across browsers. In WebKit, clicking
    // a button may leave focus elsewhere.
    await action.focus();
    await action.press('Enter');

    await expect(lower).not.toBeVisible();
    await expect(upper).toBeVisible();
    await expect(action).toBeFocused();
});

test('closing a Dialog primitive from a child Popover restores focus to the original trigger', async ({ page }) => {
    const trigger = page.getByRole('button', { name: 'Открыть нижнее окно', exact: true });
    await trigger.click();
    const lower = page.getByRole('dialog', { name: 'Нижнее окно', exact: true });
    await lower.getByRole('button', { name: 'Открыть дочерний Popover', exact: true }).click();
    const child = page.getByRole('dialog', { name: 'Дочерний Popover', exact: true });
    const close = child.getByRole('button', { name: 'Закрыть нижнее из Popover', exact: true });
    await close.focus();
    await close.press('Enter');

    await expect(lower).not.toBeVisible();
    await expect(child).not.toBeVisible();
    await expect(trigger).toBeFocused();
});
