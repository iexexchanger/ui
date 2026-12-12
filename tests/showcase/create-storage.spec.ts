import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Waits for the live grid to load before locating a specific card.
 *
 * @param page A browser tab with isolated editor state.
 * @param query Initial style parameters including the leading question mark.
 * @returns The preview region, excluding editor controls.
 */
async function openDashboard(page: Page, query = ''): Promise<Locator> {
    await page.goto('/create' + query);
    const dashboard = page.locator('iex-workspace-samples');
    await expect(dashboard.getByRole('heading', { name: 'Launch checklist' })).toBeVisible();
    return dashboard;
}

/**
 * Changing plans updates free space and colored segment lengths. File sizes, selection focus, and
 * project settings must stay unchanged.
 */
test('Storage usage recalculates proportions and free space when the plan changes', async ({ page }) => {
    const dashboard = await openDashboard(page, '?chartColor=blue');
    const title = dashboard.getByRole('heading', { name: 'Storage usage', exact: true });
    await expect(title).toHaveCount(1);
    const card = dashboard
        .getByRole('article')
        .filter({ has: page.getByRole('heading', { name: 'Storage usage' }) });
    const meter = card.getByRole('meter', { name: 'Storage used' });
    await expect(meter).toHaveAttribute('aria-valuemax', '100');
    await expect(meter).toHaveAttribute('aria-valuenow', '68');
    await expect(card.getByText('32 GB free')).toBeVisible();
    await expect(card.getByText('68% used')).toBeVisible();
    const images = meter.locator('span').first();
    await expect(images).toHaveCSS('background-color', 'rgb(29, 78, 216)');
    const initial = await images.evaluate((bar) => bar.getBoundingClientRect().width);
    const plan = card.getByRole('combobox', { name: 'Storage plan' });
    await plan.click();
    await page.getByRole('option', { name: 'Plus', exact: true }).click();
    await expect(plan).toBeFocused();
    await expect(meter).toHaveAttribute('aria-valuemax', '250');
    await expect(meter).toHaveAttribute('aria-valuenow', '68');
    await expect(card.getByText('182 GB free')).toBeVisible();
    await expect(card.getByText('27.2% used')).toBeVisible();
    expect(await images.evaluate((bar) => bar.getBoundingClientRect().width)).toBeCloseTo(
        initial * 0.4,
        0,
    );
    await page.getByRole('button', { name: 'Dark preview' }).click();
    await expect(images).toHaveCSS('background-color', 'rgb(147, 197, 253)');
    await expect(plan).toContainText('Plus');
});

/**
 * The group accepts keyboard input and clicks on descriptions. Selection affects only the example,
 * leaving the editor URL and Share dialog unchanged.
 */
test('Share access displays link permissions and supports keyboard navigation', async ({
    page,
}) => {
    const dashboard = await openDashboard(page);
    const group = dashboard.getByRole('radiogroup', { name: 'Folder link access' });
    await expect(group).toHaveCount(1);
    const initial = page.url();
    const status = dashboard.getByRole('status', { name: 'Current access' });
    const owner = group.getByRole('radio', { name: 'Only me', exact: true });
    const team = group.getByRole('radio', { name: 'Workspace', exact: true });
    const publicLink = group.getByRole('radio', { name: 'Anyone with link', exact: true });
    await expect(owner).toBeChecked();
    await expect(status).toHaveText('Private');
    await owner.press('ArrowDown');
    await expect(team).toBeFocused();
    await expect(team).toBeChecked();
    await expect(status).toHaveText('Members');
    await expect(publicLink).toHaveAccessibleDescription('No sign-in required.');
    await group.getByText('No sign-in required.').click();
    await expect(publicLink).toBeChecked();
    await expect(status).toHaveText('Public');
    await publicLink.press('Home');
    await expect(owner).toBeChecked();
    await expect(status).toHaveText('Private');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(initial);
});

/**
 * On a narrow RTL canvas, the native select and radio group support mirrored navigation and
 * selection of the largest capacity.
 */
test('storage and sharing cards support native selection in a narrow RTL layout', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    const dashboard = await openDashboard(page, '?base=native&dir=rtl&mode=dark&font=geist-mono');
    const plan = dashboard.getByRole('combobox', { name: 'Storage plan' });
    await expect(plan).toHaveCount(1);
    await plan.selectOption('Pro');
    await expect(dashboard.getByText('432 GB free')).toBeVisible();
    const group = dashboard.getByRole('radiogroup', { name: 'Folder link access' });
    await group.getByRole('radio', { name: 'Only me' }).press('ArrowLeft');
    await expect(group.getByRole('radio', { name: 'Workspace' })).toBeChecked();
    for (const title of ['Storage usage', 'Share access']) {
        const card = dashboard.getByRole('article').filter({ hasText: title });
        expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
});
