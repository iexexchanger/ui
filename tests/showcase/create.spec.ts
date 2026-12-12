import { expect, test, type Page } from '@playwright/test';

/**
 * Chooses an option by the accessible name of an editor field outside the live examples.
 *
 * @param page The new project editor tab.
 * @param field Setting name, such as Theme or Radius.
 * @param choice The option’s visible label.
 */
async function chooseSetting(page: Page, field: string, choice: string): Promise<void> {
    await page
        .getByRole('region', { name: 'Customize' })
        .getByRole('combobox', { name: field, exact: true })
        .click();
    await page.getByRole('option', { name: choice, exact: true }).click();
}

/**
 * The editor’s local theme, text direction, and font must leave the rest of the site unchanged.
 * The URL preserves the selection across reloads.
 */
test('project settings affect only the preview and survive reloads', async ({
    page,
}) => {
    await page.goto('/create');
    const preview = page.getByRole('region', { name: 'Live preview' });
    await expect(preview).toBeVisible();
    const root = page.locator('html');
    const originalClass = await root.getAttribute('class');
    const primary = await preview.evaluate((element) =>
        getComputedStyle(element).getPropertyValue('--primary'),
    );
    await chooseSetting(page, 'Theme', 'Blue');
    await expect(preview).not.toHaveCSS('--primary', primary);
    await chooseSetting(page, 'Radius', 'None');
    await expect(preview).toHaveCSS('--radius', '0rem');
    await chooseSetting(page, 'Heading', 'Georgia');
    await expect(preview).toHaveCSS('--font-heading', /Georgia/);
    await page.getByRole('button', { name: 'Dark preview' }).click();
    await page.getByRole('button', { name: 'Right-to-left' }).click();
    await expect(preview).toHaveAttribute('dir', 'rtl');
    await expect(preview).toHaveAttribute('data-theme', 'dark');
    expect(await root.getAttribute('class')).toBe(originalClass);
    await expect(page).toHaveURL(/theme=blue/);
    await page.reload();
    await expect(preview).toHaveAttribute('dir', 'rtl');
    await expect(preview).toHaveCSS('--radius', '0rem');
    await expect(preview).toHaveAttribute('data-theme', 'dark');
});

/**
 * Checks that history records each operation atomically and respects the accent lock.
 */
test('Shuffle skips locked fields and supports undo', async ({ page }) => {
    await page.goto('/create');
    const controls = page.getByRole('region', { name: 'Customize' });
    await expect(controls).toBeVisible();
    await chooseSetting(page, 'Theme', 'Emerald');
    await controls.getByRole('button', { name: 'Lock Theme', exact: true }).click();
    await controls.getByRole('button', { name: 'Shuffle', exact: true }).click();
    await expect(controls.getByRole('combobox', { name: 'Theme', exact: true })).toContainText(
        'Emerald',
    );
    await expect(page).toHaveURL(/style=/);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page).not.toHaveURL(/style=/);
    await expect(page).toHaveURL(/theme=emerald/);
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(page).toHaveURL(/style=/);
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Reset project' }).click();
    await expect(page).toHaveURL(/\/create$/);
});

/**
 * A short code carries styles. The full link also carries direction, field type, and the open
 * example. An invalid code must leave the project unchanged.
 */
test('preset codes and links transfer different sets of settings', async ({ page }) => {
    await page.goto('/create?base=native&dir=rtl');
    await chooseSetting(page, 'Preset', 'Maia');
    const openShare = page.getByRole('button', { name: 'Share', exact: true });
    await openShare.click();
    const share = page.getByRole('dialog', { name: 'Share project' });
    const link = await share
        .getByRole('textbox', { name: 'Project link', exact: true })
        .inputValue();
    const code = await share
        .getByRole('textbox', { name: 'Preset code', exact: true })
        .inputValue();
    expect(code).toMatch(/^iex1-[a-z0-9]+$/);
    expect(link).toContain('base=native');
    expect(link).toContain('dir=rtl');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Right-to-left' }).click();
    await chooseSetting(page, 'Theme', 'Teal');
    await page.getByRole('button', { name: 'Open preset', exact: true }).click();
    const open = page.getByRole('dialog', { name: 'Open preset' });
    const input = open.getByLabel('Preset code or project link');
    const apply = open.getByRole('button', { name: 'Apply' });
    await input.fill('iex1-111');
    await apply.click();
    await expect(open.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/theme=teal/);
    await input.fill('?');
    await apply.click();
    await expect(page).toHaveURL(/theme=teal/);
    await expect(open.getByRole('alert')).toBeVisible();
    await input.fill(code);
    await apply.click();
    await expect(open).toBeHidden();
    await expect(page).not.toHaveURL(/dir=rtl/);
    await expect(page).toHaveURL(/theme=rose/);
    await page.getByRole('button', { name: 'Open preset', exact: true }).click();
    await input.fill(link);
    await apply.click();
    await expect(page).toHaveURL(link);
});

/**
 * On phones, the panel stays clear of the workspace. Select fields retain their values when users
 * collapse and reopen settings.
 */
test('the mobile editor switches examples and cursor styles without clipping', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/create');
    const toggle = page.getByRole('button', { name: 'Customize', exact: true });
    await toggle.click();
    await chooseSetting(page, 'Style', 'Sera');
    await toggle.click();
    await page.getByRole('button', { name: 'Pointer cursor', exact: true }).click();
    const preview = page.getByRole('region', { name: 'Live preview' });
    await expect(preview).toHaveCSS('--cursor-pointer', 'pointer');
    await page.getByRole('button', { name: 'Styles', exact: true }).click();
    await expect(page).toHaveURL(/sample=preview/);
    const finder = page.getByRole('combobox', { name: 'Preview example' });
    await finder.click();
    await page.getByRole('combobox', { name: 'Find a component' }).fill('Button');
    await page.getByRole('option', { name: 'Button', exact: true }).click();
    await expect(page).toHaveURL(/sample=button/);
    await expect(page.getByRole('link', { name: 'Open docs' })).toHaveAttribute(
        'href',
        '/components/button',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

/**
 * Moves the pointer without committing a choice, closes the list from the keyboard, and checks
 * undo before and after closing. Typing in a field must not trigger shortcuts.
 */
test('hover previews and keyboard shortcuts preserve history and text input', async ({ page }) => {
    await page.goto('/create');
    const panel = page.getByRole('region', { name: 'Customize' });
    const preview = page.getByRole('region', { name: 'Live preview' });
    const theme = panel.getByRole('combobox', { name: 'Theme', exact: true });
    await theme.click();
    await page.getByRole('option', { name: 'Violet', exact: true }).hover();
    await expect(preview).toHaveCSS('--primary', '#6d28d9');
    await expect(page).toHaveURL(/\/create$/);
    await page.keyboard.press('Escape');
    await expect(preview).toHaveCSS('--primary', '#171717');
    await expect(panel.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
    await preview.focus();
    await page.keyboard.press('d');
    await expect(preview).toHaveAttribute('data-theme', 'dark');
    await page.keyboard.press('Control+z');
    await expect(preview).toHaveAttribute('data-theme', 'light');
    await page.keyboard.press('Control+Shift+z');
    await expect(preview).toHaveAttribute('data-theme', 'dark');
    await page.keyboard.press('o');
    const input = page.getByLabel('Preset code or project link');
    await input.pressSequentially('rdo');
    await expect(input).toHaveValue('rdo');
    await expect(page).toHaveURL(/\/create\?mode=dark$/);
});

/**
 * A large collection must scroll inside its panel even in a narrow two-column layout with
 * absolutely positioned labels.
 */
test('the preview scrolls within the page on tablets', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 820 });
    await page.goto('/create');
    const preview = page.getByRole('region', { name: 'Live preview' });
    await expect(preview.locator('ui-calendar')).toBeVisible();
    expect(await preview.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(
        true,
    );
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(820);
});

/**
 * The theme selector keeps focus after a change. History and search shortcuts must work without
 * moving to another control.
 */
test('undo, redo, and search shortcuts work after a theme change', async ({ page }) => {
    await page.goto('/create');
    const panel = page.getByRole('region', { name: 'Customize' });
    const theme = panel.getByRole('combobox', { name: 'Theme', exact: true });
    await chooseSetting(page, 'Theme', 'Blue');
    await expect(page).toHaveURL(/theme=blue/);
    await theme.press('Control+z');
    await expect(page).toHaveURL(/\/create$/);
    await theme.press('Control+Shift+z');
    await expect(page).toHaveURL(/theme=blue/);
    await theme.press('Control+p');
    await expect(page.getByRole('combobox', { name: 'Find a component' })).toBeFocused();
});

/**
 * Disable Shuffle when every field is locked. Unlocking one field should allow only that value to
 * change.
 */
test('locking every field disables Shuffle until one is unlocked', async ({ page }) => {
    await page.goto('/create');
    const panel = page.getByRole('region', { name: 'Customize' });
    const shuffle = panel.getByRole('button', { name: 'Shuffle', exact: true });
    const locks = panel.getByRole('button', { name: /^(?:Lock|Unlock) / });
    await expect(locks.first()).toBeVisible();
    for (const lock of await locks.all()) {
        await lock.click();
    }
    await expect(shuffle).toBeDisabled();
    await panel.getByRole('button', { name: 'Unlock Theme' }).click();
    await expect(shuffle).toBeEnabled();
    await shuffle.click();
    await expect(page).toHaveURL(/\/create\?theme=[a-z]+$/);
});

/**
 * Stub only the system clipboard write. The dialog must allow link and code selection without
 * modifying the developer’s clipboard.
 */
test('both Share buttons copy the exact values of their labeled fields', async ({ page }) => {
    await page.addInitScript(() => {
        /**
         * A successful command requires selected text. A hidden field can retain its value after
         * losing focus inside the dialog.
         */
        document.execCommand = (command: string): boolean => {
            const selected = document.activeElement;
            if (command !== 'copy' || !(selected instanceof HTMLTextAreaElement)) {
                return false;
            }
            const text = selected.value.slice(selected.selectionStart, selected.selectionEnd);
            document.documentElement.setAttribute('data-copied', text);
            return Boolean(text);
        };
    });
    await page.goto('/create?theme=teal&mode=dark');
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    const share = page.getByRole('dialog', { name: 'Share project' });
    const code = await share.getByRole('textbox', { name: 'Preset code' }).inputValue();
    await share.getByRole('button', { name: 'Copy project link' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-copied', page.url());
    await share.getByRole('button', { name: 'Copy preset code' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-copied', code);
});

/**
 * On a laptop, the panel must show every setting through the menu accent so users can lock any
 * field before choosing Shuffle.
 */
test('the settings panel shows all options at once on a laptop', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/create');
    const settings = page.getByRole('region', { name: 'Customize' });
    await expect(settings.getByRole('combobox', { name: 'Preset' })).toBeInViewport({ ratio: 1 });
    await expect(settings.getByRole('combobox', { name: 'Menu accent' })).toBeInViewport({
        ratio: 1,
    });
    await expect(settings.getByRole('button', { name: 'Lock Menu accent' })).toBeInViewport({
        ratio: 1,
    });
});

/**
 * The swatches represent the selected project. Check their rendered colors because the surrounding
 * editor may use another color scheme.
 */
test('accent and chart swatches match the selected mode', async ({ page }) => {
    await page.goto('/create?theme=blue&chartColor=rose');
    const panel = page.getByRole('region', { name: 'Customize' });
    const theme = panel.getByRole('combobox', { name: 'Theme', exact: true }).locator('.swatch');
    const chart = panel.getByRole('combobox', { name: 'Chart', exact: true }).locator('.swatch');
    await expect(theme).toHaveCSS('background-color', 'rgb(29, 78, 216)');
    await expect(chart).toHaveCSS('background-color', 'rgb(190, 18, 60)');
    await page.getByRole('button', { name: 'Dark preview' }).click();
    await expect(theme).toHaveCSS('background-color', 'rgb(147, 197, 253)');
    await expect(chart).toHaveCSS('background-color', 'rgb(253, 164, 175)');
});
