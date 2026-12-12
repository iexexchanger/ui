import { expect, test } from '@playwright/test';

/**
 * Checks shared task state and working toggles in the live grid. The progress value and list
 * membership must change independently of the other cards.
 */
test('users can check tasks and filter documents in the first collection', async ({ page }) => {
    await page.goto('/create');
    const samples = page.locator('iex-create-samples');
    await expect(samples.getByText('2 of 4 complete')).toBeVisible();
    await samples.getByRole('checkbox', { name: 'Review content' }).press('Space');
    await expect(samples.getByText('3 of 4 complete')).toBeVisible();
    await expect(samples.getByRole('progressbar', { name: 'Launch progress' })).toHaveAttribute(
        'aria-valuenow',
        '75',
    );
    await expect(samples.getByText('Brand guidelines')).toBeVisible();
    await samples.getByRole('button', { name: 'Starred', exact: true }).click();
    await expect(samples.getByText('Design system')).toBeVisible();
    await expect(samples.getByText('Brand guidelines')).toHaveCount(0);
    await samples.getByRole('button', { name: 'All files', exact: true }).press('Enter');
    await expect(samples.getByText('Brand guidelines')).toBeVisible();
});

/**
 * Switching the base must render a native select. The second collection keeps the entered name
 * local to the example and supports starting over.
 */
test('the second collection supports local project creation with a native select', async ({
    page,
}) => {
    await page.goto('/create?sample=preview&base=native');
    const samples = page.locator('iex-create-samples');
    const field = samples.getByRole('textbox', { name: 'Project name' });
    await field.fill('Aurora');
    await samples.getByRole('combobox', { name: 'Visibility' }).selectOption('Public');
    await samples.getByRole('button', { name: 'Create project' }).click();
    await expect(samples.getByRole('status').filter({ hasText: 'Aurora' })).toContainText('Public');
    await samples.getByRole('button', { name: 'Create another' }).press('Enter');
    await expect(field).toHaveValue('');
    await expect(samples.getByRole('button', { name: 'Create project' })).toBeFocused();
});

/**
 * Individual families load compact or detailed examples without the other cards. Both layouts must
 * remain accessible on narrow screens.
 */
test('the catalog opens a compact button and a detailed slider example', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const samples = page.locator('iex-create-samples');
    await page.goto('/create?sample=button');
    await expect(samples.getByRole('button', { name: 'Submit' })).toBeVisible();
    await page.goto('/create?sample=slider');
    await expect(samples.getByRole('slider', { name: 'Volume' })).toBeVisible();
    await expect(samples.getByRole('button', { name: 'Submit' })).toHaveCount(0);
    expect(
        await samples.evaluate((root) => root.scrollWidth - root.clientWidth),
    ).toBeLessThanOrEqual(1);
});

/**
 * Theme settings apply to examples that are already open. Clearing the last selection returns
 * focus to the filter so users can show all files again.
 */
test('theme changes preserve the selected period and keyboard focus stays in the menu', async ({ page }) => {
    await page.goto('/create');
    const samples = page.locator('iex-create-samples');
    const range = samples.getByRole('button', { name: 'Last 4 weeks' });
    await range.click();
    await page.getByRole('button', { name: 'Dark preview' }).click();
    await expect(range).toHaveAttribute('aria-pressed', 'true');
    await expect(samples.getByText('48,936')).toBeVisible();
    const starred = samples.getByRole('button', { name: 'Starred', exact: true });
    await starred.click();
    await samples.getByRole('button', { name: 'Star Design system' }).press('Space');
    await expect(samples.getByText('No starred files')).toBeVisible();
    await expect(starred).toBeFocused();
});

/**
 * The expanded hit area of a Field switch must fit alongside its label even when the fields are
 * mirrored.
 */
test('form fields stay inside the right pane on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/create?sample=field&dir=rtl&mode=dark');
    const samples = page.locator('iex-create-samples');
    await expect(samples.getByRole('switch', { name: 'Receive newsletters' })).toBeVisible();
    await expect(samples).toHaveCSS('direction', 'rtl');
    expect(
        await samples.evaluate((root) => root.scrollWidth - root.clientWidth),
    ).toBeLessThanOrEqual(1);
});
