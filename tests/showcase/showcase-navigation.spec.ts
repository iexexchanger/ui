import { expect, test } from '@playwright/test';

/**
 * Exercises both navigation levels, including a direct link with query parameters and a keyboard
 * return to the main gallery.
 */
test('the gallery and example sections identify the current route', async ({ page }) => {
    await page.goto('/examples?from=docs');
    const primary = page.getByRole('navigation', { name: 'Main navigation' });
    const sections = page.getByRole('navigation', { name: 'Example categories' });
    const active = sections.locator('[aria-current="page"]');
    await expect(active).toHaveText('All examples');
    await sections.getByRole('link', { name: 'Forms and Input' }).press('Enter');
    await expect(page).toHaveURL(/\/forms$/);
    await expect(active).toHaveText('Forms and Input');
    await expect(primary.locator('[aria-current="page"]')).toHaveText('Examples');
    await page.goBack();
    await expect(active).toHaveText('All examples');
});

/**
 * The mobile menu mounts separately. Collapsing one group with the keyboard must leave neighboring
 * links and the current route intact.
 */
test('component menu groups expand independently', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/examples');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('navigation', { name: 'Documentation and components' });
    const group = menu.getByText(/Foundations/);
    const button = menu.getByRole('link', { name: 'Button', exact: true });
    await expect(button).toBeVisible();
    await group.press('Enter');
    await expect(button).toBeHidden();
    await expect(menu.getByRole('link', { name: 'Checkbox', exact: true })).toBeVisible();
    await group.press('Space');
    await expect(button).toBeVisible();
    await expect(page).toHaveURL(/\/examples$/);
});

/**
 * Opens a deep link near the end of the catalog. Scrolling the sidebar must not move the page
 * title behind the sticky header.
 */
test('direct links show both the active link and the component title', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/components/time-input?view=detail');
    const sidebar = page.getByRole('navigation', { name: 'Documentation and components' });
    await expect(sidebar.locator('[aria-current="page"]')).toHaveText(/Time Input/);
    await expect(sidebar.locator('[aria-current="page"]')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('heading', { name: 'Time Input', level: 1 })).toBeInViewport();
});

/**
 * The section links must fit on one row on narrow screens. Check coordinates so a clipping
 * container cannot hide a missing link.
 */
test('all gallery sections fit in one row at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/examples');
    const categories = page.getByRole('navigation', { name: 'Example categories' });
    const links = categories.getByRole('link');
    await expect(links).toHaveCount(5);
    const positions = await links.evaluateAll(async (entries) => {
        await document.fonts.ready;
        return entries.map((link) => {
            const bounds = link.getBoundingClientRect();
            return { top: bounds.top, left: bounds.left, right: bounds.right };
        });
    });
    expect(new Set(positions.map((position) => position.top)).size).toBe(1);
    expect(positions.every(({ left, right }) => left >= 0 && right <= 320)).toBe(true);
    await categories.getByRole('link', { name: 'Data Display' }).click();
    await expect(page).toHaveURL(/\/data-display$/);
    await expect(categories.locator('[aria-current="page"]')).toHaveAccessibleName('Data Display');
});

/**
 * For simple components the live example and preview share one form. Both links must preserve the
 * data users enter.
 */
test('Examples opens the live form and preserves its state', async ({ page }) => {
    await page.goto('/components/time-input?view=detail');
    const form = page.locator('#preview').getByLabel('Start time');
    await form.fill('10:15');
    const sections = page.getByRole('navigation', { name: 'Component page sections' });
    await sections.getByRole('link', { name: 'Examples' }).click();
    await expect(page).toHaveURL(/time-input\?view=detail#examples$/);
    await expect(page.locator('#examples')).toHaveCount(1);
    const example = page.locator('#examples').getByLabel('Start time');
    await expect(example).toHaveValue('10:15');
    await expect(example).toBeInViewport({ ratio: 1 });
    await page.goBack();
    await expect(form).toHaveValue('10:15');
    await expect(page.getByLabel('Start time')).toHaveCount(1);
});
