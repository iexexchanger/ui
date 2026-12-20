import { expect, test } from '@playwright/test';

/**
 * A custom editor has no field directive to mark it for the group. Check the rendered
 * focus ring so an outdated attribute in the example cannot silently drop focus feedback.
 */
test('the autosizing editor shows focus on its input group', async ({ page }) => {
    await page.goto('/components/input-group#examples');
    const group = page.locator('[data-example="ig-custom"] ui-input-group');
    const editor = group.getByRole('textbox', { name: 'Autosizing input' });
    await expect(editor).toBeVisible();
    const idleShadow = await group.evaluate((element) => getComputedStyle(element).boxShadow);

    await editor.click();
    await expect(editor).toBeFocused();
    await expect(group).not.toHaveCSS('box-shadow', idleShadow);

    await editor.press('Tab');
    await expect(editor).not.toBeFocused();
    await expect(group).toHaveCSS('box-shadow', idleShadow);
});
