import { expect, test } from '@playwright/test';
import { PROVIDERS } from '../../apps/app/src/app/provider-reference.generated';

/**
 * Filtering by an option should reveal its owner without dropping the rest of the API on reset.
 */
test('finds provider options and restores the reference on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 730 });
    await page.goto('/docs/providers');
    const main = page.getByRole('main');
    await expect(main.locator('h1')).toHaveText('Providers & Configuration');
    const search = main.getByRole('searchbox', { name: 'Find a provider' });
    const entries = main.locator('section[id^="provide"] h3');
    const names = PROVIDERS.map((provider) => provider.name);
    expect(names).toEqual(
        expect.arrayContaining([
            'provideUiProfile',
            'provideUiErrors',
            'provideUiResources',
            'provideUiFormEditors',
        ]),
    );
    await expect(entries).toHaveText(names);
    await search.fill('SEARCHthreshold');
    await expect(entries).toHaveText(['provideUiAdaptiveControls']);
    await search.fill('nonexistent-option');
    await expect(main.getByText('No matching providers.')).toBeVisible();
    await search.fill('');
    await expect(entries).toHaveText(names);
    await page.locator('html').evaluate((root) => {
        root.setAttribute('dir', 'rtl');
        root.style.fontSize = '200%';
    });
    expect(await main.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(
        1,
    );
});

/**
 * Switching injectors must change the actual popup, release modal focus and retain the form value.
 * Every example imports the drawer package. Wait for the selected policy before interacting
 * with the replacement trigger, including when Angular replays the profile click after hydration.
 */
test('runs the copied profiles on the same selection', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/docs/providers');
    const preview = page.locator('#profiles');
    const trigger = preview.getByRole('combobox', { name: 'Time zone' });
    await preview.getByRole('button', { name: 'Mobile', exact: true }).click();
    await expect(preview.locator('pre:visible')).toContainText("select: 'drawer'");
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('option', { name: 'London' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await preview.getByRole('button', { name: 'Desktop', exact: true }).click();
    await expect(preview.locator('pre:visible')).toContainText("select: 'anchored'");
    await expect(trigger).toContainText('London');
    await trigger.click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await page.keyboard.press('Escape');
    await preview.getByRole('button', { name: 'Tablet', exact: true }).click();
    await expect(preview.locator('pre:visible')).toContainText('container');
    await trigger.click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await page.setViewportSize({ width: 390, height: 900 });
    await trigger.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await preview.getByRole('button', { name: 'WebView', exact: true }).click();
    await expect(preview.locator('pre:visible')).toContainText('webViewHost');
    await trigger.click();
    await expect(dialog).toBeVisible();
    await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 900 });
    expect(
        await page.evaluate(() =>
            document.dispatchEvent(new Event('ui-host-back', { cancelable: true })),
        ),
    ).toBe(false);
    await expect(trigger).toBeFocused();
    expect(
        await page.evaluate(() =>
            document.dispatchEvent(new Event('ui-host-back', { cancelable: true })),
        ),
    ).toBe(true);
});

/**
 * Both the changelog and a direct API link should reach the intended section, even when a
 * previous search has filtered its heading out of the reference.
 */
test('opens provider deep links from the changelog and setup', async ({ page }) => {
    await page.goto('/docs/changelog');
    const main = page.getByRole('main');
    await main.getByRole('searchbox', { name: 'Search changelog' }).fill('Try Angular provider');
    await expect(main.locator('article time[datetime]')).toHaveCount(1);
    const entry = main.locator('#providers-and-configuration');
    await entry.getByRole('link', { name: 'Provider reference' }).click();
    await expect(page).toHaveURL(/\/docs\/providers#reference$/);
    const search = main.getByRole('searchbox', { name: 'Find a provider' });
    await expect(search).toBeInViewport();
    await search.fill('cookieName');
    await expect(main.locator('#reference h3')).toHaveText(['provideTheme']);
    await main.locator('#setup').getByRole('link', { name: 'provideUiAdaptiveControls()' }).click();
    await expect(main.locator('#provideUiAdaptiveControls h3')).toBeInViewport();
    await expect(search).toHaveValue('');
});

/**
 * The copyable editor configuration and the injector driving the preview must agree.
 */
test('applies the combined language and container settings to a mobile picker', async ({
    page,
}) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('/docs/providers#profiles');
    const profile = page.locator('#profiles');
    await profile.getByRole('button', { name: 'Editor', exact: true }).click();
    await expect(profile.locator('pre:visible')).toContainText('protectUnsavedChanges');
    await expect(profile.locator('[uiPreferences]')).toHaveAttribute('lang', 'ru-RU');
    const trigger = profile.getByRole('combobox', { name: 'Time zone' });
    await trigger.click();
    const panel = page.getByRole('dialog');
    await expect(panel).toBeVisible();
    await panel.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await expect(panel).toHaveCount(0);
    await expect(trigger).toBeFocused();
});
