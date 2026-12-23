import { expect, test, type Page } from '@playwright/test';

/**
 * Reads the same portable document a consumer can copy from the export dialog.
 * @param page Open Create editor.
 * @returns The original JSON including both modes and editor settings.
 */
async function exportedProfile(page: Page): Promise<string> {
    await page.getByRole('button', { name: 'Create Project', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Project' });
    await dialog.getByRole('radio', { name: 'Theme', exact: true }).check();
    await dialog.getByRole('radio', { name: 'Profile', exact: true }).check();
    await expect(dialog.getByRole('textbox', { name: 'JSON', exact: true })).toHaveValue(
        /schemaVersion/,
    );
    return dialog.getByRole('textbox', { name: 'JSON', exact: true }).inputValue();
}

test('the design showcase is discoverable from the theme guides', async ({ page }) => {
    await page.goto('/docs/theme-builder');
    const sidebar = page.locator('aside.site-sidebar');
    const link = sidebar.getByRole('link', { name: 'Design showcase' });
    await expect(link).toHaveAttribute('href', '/design-showcase');
    await link.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Design showcase' })).toBeVisible();
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(
        page.getByRole('banner').getByRole('link', { name: 'Themes', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
});

test('a brand survives export, revision rollback and a visit to Typeset', async ({ page }) => {
    await page.goto('/create?theme=emerald&chartColor=blue&fontHeading=georgia');
    const source = await exportedProfile(page);
    expect(JSON.parse(source)).toMatchObject({
        schemaVersion: 2,
        light: { '--primary': '#047857' },
        editor: { create: { theme: 'emerald', chartColor: 'blue', fontHeading: 'georgia' } },
    });
    await page.goto('/docs/theme-builder');
    await page.getByLabel('Paste theme').fill(source);
    await page.getByRole('button', { name: 'Apply import' }).click();
    const primary = page.getByLabel('Primary hex', { exact: true });
    await expect(primary).toHaveValue('#047857');
    const tools = page.locator('iex-profile-tools');
    await tools.locator('summary').first().click();
    await tools.getByLabel('Revision name').fill('Emerald');
    await tools.getByRole('button', { name: 'Save revision' }).click();
    await tools.getByRole('button', { name: 'Compare', exact: true }).click();
    await primary.fill('#345678');
    await tools.getByText('Compare with baseline').click();
    await expect(tools.locator('[aria-label="Baseline controls"] button')).toHaveCSS(
        'background-color',
        'rgb(4, 120, 87)',
    );
    await expect(tools.locator('[aria-label="Draft controls"] button')).toHaveCSS(
        'background-color',
        'rgb(52, 86, 120)',
    );
    await tools.getByLabel('Reset light --primary', { exact: true }).click();
    await expect(primary).toHaveValue('#047857');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(primary).toHaveValue('#345678');
    await tools.getByRole('button', { name: 'Restore' }).click();
    await expect(primary).toHaveValue('#047857');
    await page.getByRole('button', { name: 'Full profile' }).click();
    await expect(page.getByLabel('Theme source')).toHaveValue(/^\{/);
    expect(JSON.parse(await page.getByLabel('Theme source').inputValue())).toEqual(
        JSON.parse(source),
    );
    await page.setViewportSize({ width: 320, height: 740 });
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 320);
    await tools.getByRole('link', { name: 'Open Typeset' }).click();
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.getByRole('combobox', { name: 'Size', exact: true }).click();
    await page.getByRole('option', { name: '16px', exact: true }).click();
    await page.getByRole('link', { name: 'Create', exact: true }).click();
    expect(JSON.parse(await exportedProfile(page))).toMatchObject({
        light: { '--primary': '#047857', '--ui-text-size': '16px' },
        dark: { '--primary': '#6ee7b7', '--ui-text-size': '16px' },
        editor: { create: { theme: 'emerald', chartColor: 'blue', fontHeading: 'georgia' } },
    });
});

test('resetting a project clears imported overrides and undo restores both modes', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto('/docs/theme-builder');
    await page.getByLabel('Primary hex', { exact: true }).fill('#345678');
    const tools = page.locator('iex-profile-tools');
    await tools.locator('summary').first().click();
    await tools.getByRole('button', { name: 'compact', exact: false }).click();
    await tools.getByRole('link', { name: 'Open Create' }).click();
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Reset project' }).click();
    expect(JSON.parse(await exportedProfile(page))).toMatchObject({
        density: 'default',
        light: { '--primary': '#171717' },
    });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    expect(JSON.parse(await exportedProfile(page))).toMatchObject({
        density: 'compact',
        light: { '--primary': '#345678' },
    });
});
