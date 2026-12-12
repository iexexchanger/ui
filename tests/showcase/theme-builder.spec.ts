import { expect, test } from '@playwright/test';

/**
 * Theme changes affect only the preview. Undo must restore both previous palettes and leave the
 * showcase mode switch untouched.
 */
test('Theme Builder isolates its preview and suggests a contrast fix', async ({
    page,
}) => {
    await page.goto('/docs/theme-builder');
    await expect(page.getByRole('heading', { level: 1, name: 'Theme Builder' })).toBeVisible();
    const original = await page.locator('html').getAttribute('class');
    const preview = page.getByRole('region', { name: 'Live preview' });
    const primary = page.getByLabel('Primary hex', { exact: true });
    const initial = await primary.inputValue();
    await primary.fill('#ffffff');
    await expect(preview.getByRole('button', { name: 'Save settings' })).toHaveCSS(
        'background-color',
        'rgb(255, 255, 255)',
    );
    const fix = page.getByRole('button', { name: 'Fix primary button contrast' });
    await fix.click();
    await expect(page.getByLabel('Primary text hex')).toHaveValue('#000000');
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(fix).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(primary).toHaveValue(initial);
    await page.getByRole('button', { name: 'Dark palette' }).click();
    await expect(primary).not.toHaveValue(initial);
    expect(await page.locator('html').getAttribute('class')).toBe(original);
});

/**
 * Restores a document from each export format, including selection of a local file. Invalid input
 * must leave the current work intact.
 */
test('Theme Builder imports CSS, SCSS, and JSON and preserves the project on failure', async ({
    page,
}) => {
    await page.goto('/docs/theme-builder');
    const primary = page.getByLabel('Primary hex', { exact: true });
    const preset = page.getByRole('button', { name: 'Violet', exact: true });
    await preset.click();
    await expect(preset).toHaveAttribute('aria-pressed', 'true');
    const violet = await primary.inputValue();
    for (const format of ['CSS', 'SCSS', 'JSON']) {
        const selectFormat = page.getByRole('button', { name: format, exact: true });
        await selectFormat.click();
        await expect(selectFormat).toHaveAttribute('aria-pressed', 'true');
        const code = await page.getByLabel('Theme source').inputValue();
        expect(code).toContain(violet);
        await page.getByRole('button', { name: 'Graphite', exact: true }).click();
        await expect(primary).not.toHaveValue(violet);
        await page.getByLabel('Open theme file').setInputFiles({
            name: 'theme.' + format.toLowerCase(),
            mimeType: 'text/plain',
            buffer: Buffer.from(code),
        });
        await expect(primary).toHaveValue(violet);
    }
    await page.getByLabel('Paste theme').fill('{"schemaVersion":2}');
    await page.getByRole('button', { name: 'Apply import' }).click();
    await expect(page.getByRole('alert')).toContainText('Unable to import');
    await expect(primary).toHaveValue(violet);
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Download JSON' }).click();
    expect((await download).suggestedFilename()).toBe('iex-theme.json');
});

/**
 * Checks text direction and control wrapping on narrow screens where page overflow could push
 * actions offscreen.
 */
test('Theme Builder fits a 320 px screen in either direction', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto('/docs/theme-builder');
    await expect(page.getByRole('region', { name: 'Live preview' })).toBeVisible();
    for (const dir of ['ltr', 'rtl']) {
        await page.locator('html').evaluate((html, value) => html.setAttribute('dir', value), dir);
        const overflow = await page
            .locator('html')
            .evaluate((html) => html.scrollWidth - html.clientWidth);
        expect(overflow).toBe(0);
    }
});

/**
 * Exercises profile and size edits inside the preview, including partial hex color input and
 * keyboard navigation.
 */
test('Theme Builder retains the last valid palette and updates the live form example', async ({
    page,
}) => {
    await page.goto('/docs/theme-builder');
    const preview = page.getByRole('region', { name: 'Live preview' });
    const source = page.getByLabel('Theme source');
    // The field appears before Angular writes the initial palette CSS into it.
    await expect(source).toHaveValue(/--primary: #4338ca;/);
    const before = await source.inputValue();
    const field = page.getByLabel('Primary hex', { exact: true });
    await field.fill('#35');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(source).toHaveValue(before);
    await field.fill('#355566');
    await expect(source).toHaveValue(/--primary: #355566;/);
    await page.getByRole('slider', { name: 'Input height' }).press('ArrowRight');
    await expect(source).toHaveValue(/--input-control-height: 2.625rem;/);
    await page.getByRole('button', { name: 'RTL', exact: true }).click();
    await expect(preview).toHaveAttribute('dir', 'rtl');
    const displayName = preview.getByLabel('Display name');
    const save = preview.getByRole('button', { name: 'Save settings' });
    await displayName.fill('');
    await expect(save).toBeDisabled();
    await displayName.fill('Cleo');
    await save.click();
    await expect(preview.getByRole('status')).toHaveText('Preview saved for Cleo.');
});
