import { expect, test } from '@playwright/test';

/**
 * AI guides share a single section on desktop and in the phone menu. Use keyboard
 * activation so missing focus targets and links hidden by a collapsed group are visible.
 */
test('the AI section opens each guide and keeps a single current page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/docs/installation');
    const sidebar = page.getByRole('navigation', { name: 'Documentation and components' });
    await expect(sidebar.getByRole('heading', { name: 'AI', exact: true })).toBeVisible();
    for (const [title, path] of [
        ['MCP', 'mcp'],
        ['Skills', 'skills'],
        ['Registry', 'registry'],
        ['llms.txt', 'llms'],
    ]) {
        const link = sidebar.getByRole('link', { name: title, exact: true });
        await link.focus();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL('/docs/' + path);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
        await expect(sidebar.locator('[aria-current="page"]')).toHaveText(title);
    }
    await page.goBack();
    await expect(page).toHaveURL('/docs/registry');
    await expect(page.locator('#local-catalog pre')).toContainText('iex-ui registry health');
});

test('the phone menu opens the MCP guide and keeps the CLI assistant link usable', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto('/docs/cli#assistant');
    await expect(page.locator('#assistant')).toBeInViewport();
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('dialog', { name: 'iEX UI navigation' });
    await menu.getByRole('link', { name: 'MCP', exact: true }).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL('/docs/mcp');
    const config = page.locator('#client-config pre').first();
    await expect(config).toContainText('command = "npx"');
    const picker = page.getByRole('combobox', { name: 'MCP client' });
    for (const name of ['Codex', 'Cursor', 'Claude Code', 'VS Code']) {
        await picker.selectOption({ label: name });
        const panel = page.locator('#client-config [role="tabpanel"]:visible');
        const code = panel.locator('pre');
        await expect(code).toContainText('@iexexchanger/ui-cli');
        await expect(code).not.toContainText('node_modules');
        expect(
            await code.evaluate((node) => node.scrollWidth - node.clientWidth),
        ).toBeLessThanOrEqual(1);
        if (name !== 'Codex') {
            const value: unknown = JSON.parse(await code.innerText());
            expect(value).toEqual({
                mcpServers: {
                    'iex-ui': {
                        type: 'stdio',
                        command: 'npx',
                        args: ['--offline', '--no', '@iexexchanger/ui-cli', 'mcp'],
                    },
                },
            });
        }
    }
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 320);
    await page
        .locator('article')
        .getByRole('link', { name: 'Skills', exact: true })
        .first()
        .click();
    await expect(page).toHaveURL('/docs/skills');
    await expect(page.locator('#install-skill pre').first()).toHaveText(
        'npx skills add iexexchanger/ui',
    );
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 320);
});

test('MCP client tabs expose the right file and configuration to keyboard users', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/docs/mcp#client-config');
    const section = page.locator('#client-config');
    const codex = section.getByRole('tab', { name: 'Codex' });
    const panel = section.getByRole('tabpanel');
    await expect(panel.getByText('.codex/config.toml', { exact: true })).toBeVisible();
    await codex.focus();
    await page.keyboard.press('ArrowRight');
    await expect(section.getByRole('tab', { name: 'Cursor' })).toBeFocused();
    await expect(panel.getByText('.cursor/mcp.json', { exact: true })).toBeVisible();
    await page.keyboard.press('End');
    await expect(panel.getByText('.mcp.json', { exact: true })).toBeVisible();
    await expect(panel.locator('pre')).toContainText('"mcpServers"');
    await page.keyboard.press('Home');
    await expect(codex).toBeFocused();
    await expect(panel.locator('pre')).toContainText('[mcp_servers.iex-ui]');
});
