import { expect, test } from '@playwright/test';

/**
 * Checks the Alert example’s template and class. Bindings and decorators need distinct styles
 * while retaining their brackets, quotes, and @ signs.
 */
test('Alert distinguishes Angular tags, bindings, values, and types', async ({ page }) => {
    await page.goto('/components/alert');
    const frame = page.getByRole('region', { name: 'Interactive preview' });
    await frame.getByRole('button', { name: 'View Code' }).click();
    const source = frame.locator('.component-code-full code');
    await expect(source).toContainText('<ui-alert');
    expect(await source.locator('.code-attribute').allTextContents()).toContain('[icon]');
    expect(await source.locator('.code-string').allTextContents()).toContain('"check"');
    await frame.getByRole('button', { name: 'TypeScript' }).click();
    await expect(source).toContainText('export class AlertPreviewComponent');
    expect(await source.locator('.code-keyword').allTextContents()).toContain('@Component');
    expect(await source.locator('.code-type').allTextContents()).toContain('AlertPreviewComponent');
});
