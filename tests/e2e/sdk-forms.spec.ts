import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Wait for the form so Angular handlers and the local search provider receive keystrokes
 * regardless of how the page loaded.
 */
test.beforeEach(async ({ page }) => {
    await page.goto('/sdk-forms');
    await assertFixtureBuild(page);
    await expect(page.locator('#sdk-forms')).toHaveAttribute('data-hydrated', 'ready');
});

/**
 * Typing in a closed Select searches the current route’s options. The CVA model and visible label
 * update without opening the panel.
 */
test('typing changes the region in a closed Select', async ({ page }) => {
    const region = page.getByRole('combobox', { name: 'Регион', exact: true });
    await expect(region).toContainText('Альфа');
    await region.press('c');
    await expect(region).toContainText('Canada');
    await expect(region).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#project-model')).toHaveText('Apollo|false|ca');
    await expect(page.locator('#project-dirty')).toHaveText('false|true');
});

/**
 * Compares control values with the model and submitted form fields. The keyboard changes Switch
 * and the portal handles Select.
 */
test('keyboard input and region selection update Angular Forms and FormData', async ({ page }) => {
    const project = page.getByRole('textbox', { name: 'Название проекта', exact: true });
    const notifications = page.getByRole('switch', { name: 'Уведомления', exact: true });
    const region = page.getByRole('combobox', { name: 'Регион', exact: true });
    await project.fill('Atlas');
    await project.press('Tab');
    await notifications.press('Space');
    await region.press('ArrowDown');
    await page.getByRole('option', { name: 'Бета', exact: true }).click();
    await expect(project).toHaveValue('Atlas');
    await expect(notifications).toBeChecked();
    await expect(region).toContainText('Бета');
    await expect(page.locator('#project-model')).toHaveText('Atlas|true|b');
    await expect(page.locator('#project-dirty')).toHaveText('true|true');
    await page.getByRole('button', { name: 'Применить проект', exact: true }).click();
    await expect(page.locator('#project-applied')).toHaveText('1');
    await expect(page.locator('#project-form')).toHaveText(
        JSON.stringify([
            ['project', 'Atlas'],
            ['notifications', 'on'],
            ['region', 'b'],
        ]),
    );
});

/**
 * Confirm that the cancelable event fired. A broken button could otherwise make the form appear to
 * stay pristine.
 */
test('canceling selection preserves the previous region and keeps the form pristine', async ({ page }) => {
    const region = page.getByRole('combobox', { name: 'Регион', exact: true });
    await region.click();
    await page.getByRole('option', { name: 'Запрещённый регион', exact: true }).click();
    await expect(page.locator('#project-canceled')).toHaveText('1');
    await expect(region).toContainText('Альфа');
    await expect(page.locator('#project-model')).toHaveText('Apollo|false|a');
    await expect(page.locator('#project-dirty')).toHaveText('false|false');
});
