import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('Create opens the project dialog and restores focus on Escape', async ({ page }) => {
    await page.goto('/create');
    const trigger = page.getByRole('button', { name: 'Create Project', exact: true });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Create Project' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Download ZIP' })).toBeEnabled();
    await expect(dialog.locator('.source input')).toHaveCount(0);
    await expect(dialog.getByRole('textbox', { name: 'Commands', exact: true })).toHaveValue(
        'cd my-app\npnpm install\npnpm run start',
    );
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
});

test('the export dialog shows package manager commands, validates the directory name, and supports manual copying', async ({
    page,
}) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
            value: {
                writeText: () => Promise.reject(new Error('Clipboard access denied')),
            },
        });
    });
    await page.goto('/create');
    await page.getByRole('button', { name: 'Create Project', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Project' });
    const name = dialog.getByLabel('Project name');
    const text = dialog.getByLabel('Commands', { exact: true });
    await name.fill('../outside');
    await expect(dialog.getByRole('button', { name: 'Download ZIP' })).toBeDisabled();
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    await name.fill('team-dashboard');
    await dialog.getByRole('radio', { name: 'npm', exact: true }).check();
    await expect(text).toHaveValue('cd team-dashboard\nnpm install\nnpm run start');
    await dialog.getByRole('button', { name: 'Copy commands' }).click();
    await expect(dialog.getByRole('status')).toContainText('manually');
    await expect(text).toBeFocused();
    await dialog.getByRole('radio', { name: 'Existing Project' }).check();
    await expect(text).toHaveValue(
        /^cd team-dashboard\nnpm install --save-dev --save-exact @iexexchanger\/ui-cli@2\.0\.0\n/,
    );
    await expect(text).toHaveValue(/npm exec -- iex-ui theme import iex-theme.json\nnpm install$/);
    const checkout = dialog.getByRole('checkbox', { name: 'Use the iEX UI checkout' });
    await checkout.check();
    await expect(text).toHaveValue(
        /pnpm run cli theme import iex-theme.json --cwd ..\/team-dashboard/,
    );
    await dialog.getByRole('radio', { name: 'Theme only' }).check();
    await expect(text).toHaveValue(
        'pnpm run cli theme import iex-theme.json --cwd ../team-dashboard',
    );
    await checkout.uncheck();
    await dialog.getByRole('radio', { name: 'yarn', exact: true }).check();
    await expect(text).toHaveValue('cd team-dashboard\nyarn iex-ui theme import iex-theme.json');
});

test('the 320 px layout copies extended CSS and preserves settings without horizontal scrolling', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 620 });
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
            value: {
                writeText: (text: string) => {
                    document.documentElement.dataset['clipboard'] = text;
                    return Promise.resolve();
                },
            },
        });
    });
    await page.goto('/create?theme=emerald&mode=dark&dir=rtl');
    await page.getByRole('button', { name: 'Create Project', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Project' });
    await dialog.getByRole('radio', { name: 'Theme', exact: true }).check();
    await dialog.getByRole('button', { name: 'Copy CSS' }).click();
    await expect(dialog.getByRole('status')).toContainText('Copied');
    const css = await page.locator('html').getAttribute('data-clipboard');
    expect(css).toContain('--primary: #047857;');
    expect(css).toContain('--primary: #6ee7b7;');
    expect(css).toContain('--font-heading:');
    expect(css).toContain('--chart-5:');
    await dialog.getByRole('radio', { name: 'Settings' }).check();
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Download JSON' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('iex-design.json');
    const settings = await readFile(await file.path(), 'utf8');
    expect(JSON.parse(settings)).toMatchObject({
        design: { theme: 'emerald', mode: 'dark', dir: 'rtl' },
    });
    expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
});

test('the local workspace download includes a working uiButton and no private resources', async ({
    page,
}) => {
    await page.goto('/create');
    await page.getByRole('button', { name: 'Create Project', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Project' });
    await dialog.getByRole('radio', { name: 'Workspace' }).check();
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Download ZIP' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('my-app.zip');
    const bytes = await readFile(await file.path());
    expect(bytes.readUInt32LE(0)).toBe(0x04034b50);
    expect(bytes.readUInt32LE(bytes.length - 22)).toBe(0x06054b50);
    expect(bytes.includes('my-app/apps/web/src/main.ts')).toBe(true);
    expect(bytes.includes('my-app/packages/ui/components/button/button.component.ts')).toBe(true);
    expect(bytes.includes('export class UiButtonComponent')).toBe(true);
    expect(bytes.includes('my-app/apps/web/src/fonts/OFL.txt')).toBe(true);
    expect(bytes.includes('@fortawesome/')).toBe(false);
});
