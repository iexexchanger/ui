import { expect, test } from '@playwright/test';

/**
 * The public index must lead an agent to the same instructions that a reader sees
 * before hydration. Check each actual URL and retain a direct link to the full export.
 */
test('AI guides are discoverable in HTML, Markdown, the sitemap and the text index', async ({
    request,
}) => {
    const origin = 'https://ui.iexexchanger.com';
    const index = await (await request.get('/llms.txt')).text();
    const full = await (await request.get('/llms-full.txt')).text();
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(index).toContain('## AI');
    expect(index).toContain(origin + '/llms-full.txt');
    for (const [path, section, command] of [
        ['mcp', 'client-config', '[mcp_servers.iex-ui]'],
        ['skills', 'install-skill', 'pnpm exec iex-ui skill'],
        ['registry', 'static-catalog', 'pnpm exec iex-ui registry health @iex-ui'],
        ['llms', 'index', '/components/button.md'],
    ]) {
        const url = '/docs/' + path;
        expect(index).toContain(origin + url + '.md');
        expect(sitemap).toContain('<loc>' + origin + url + '</loc>');
        const page = await request.get(url);
        expect(page.status()).toBe(200);
        const html = await page.text();
        expect(html).toContain('href="' + origin + url + '"');
        expect(html).toContain('id="' + section + '"');
        const markdown = await request.get(url + '.md');
        expect(markdown.status()).toBe(200);
        const guide = await markdown.text();
        expect(guide).toContain(command);
        expect(guide).not.toMatch(/ [.,](?:\s|$)/);
        if (path === 'mcp') {
            expect(guide).toContain('command = "npx"');
            expect(guide).not.toContain('node_modules');
            for (const file of ['.codex/config.toml', '.cursor/mcp.json', '.mcp.json']) {
                expect(guide).toContain(file);
            }
            expect(guide).toContain('"mcpServers"');
            expect(guide).toContain('iex-ui://components/button');
            expect(guide).toContain('plan_component');
            expect(guide).toContain('review_updates');
        }
        if (path === 'skills') {
            expect(guide).toContain('npx skills add iexexchanger/ui\n');
            expect(guide).toContain('npx skills sync\n');
        }
        if (path === 'registry') {
            expect(guide).toContain('https://ui.iexexchanger.com/r/{name}.json');
            expect(guide).toContain('initialized Angular workspace');
        }
        expect(full).toContain(guide);
    }
});

/**
 * Public setup examples must use the registry without a local checkout. Keep all launchers,
 * optional adapters and the Yarn PnP launcher in the exported guides as well as HTML.
 */
test('public guides cover package managers, optional plugins and Plug’n’Play', async ({
    request,
}) => {
    const installation = await (await request.get('/docs/installation.md')).text();
    expect(installation).not.toMatch(/ [.,](?:\s|$)/);
    expect(installation).not.toMatch(/git clone|pnpm run cli|\.tgz|@iexexchanger\/ui-cli@\d/);
    for (const [manager, runner] of [
        ['npm', 'npx'],
        ['pnpm', 'pnpm dlx'],
        ['yarn', 'yarn dlx'],
        ['bun', 'bunx --bun'],
    ]) {
        const cli = runner + ' @iexexchanger/ui-cli@latest';
        expect(installation).toContain(
            cli +
                ' init --preset graphite\n' +
                cli +
                ' add button dialog select --save-base\n' +
                manager +
                ' install',
        );
    }
    expect(installation).toContain('pnpm exec iex-ui add form-select-editor --dry-run');
    expect(installation).toContain("from '@ui/integrations/form-editors/select'");
    expect(installation).toContain('provideUiSelectEditor()');
    const page = await (await request.get('/docs/installation')).text();
    expect(page).toContain('id="plugins"');
    expect(page).toContain('href="https://ui.iexexchanger.com/docs/installation#plugins"');
    const mcp = await (await request.get('/docs/mcp.md')).text();
    expect(mcp).toContain('Yarn Plug');
    expect(mcp).toContain('["iex-ui", "mcp"]');
    expect(mcp).toContain('cursor-agent mcp list-tools iex-ui');
    const skills = await (await request.get('/docs/skills.md')).text();
    expect(skills).toContain('npx skills add iexexchanger/ui --list');
    for (const launcher of [
        'pnpm exec iex-ui',
        'npm exec -- iex-ui',
        'yarn iex-ui',
        'bun run iex-ui',
    ]) {
        expect(skills).toContain(launcher + ' skill\n');
        expect(skills).toContain(launcher + ' info --json\n');
        expect(mcp).toContain(launcher + ' info --json\n');
    }
});

/**
 * A Yarn workspace cannot run the pnpm launcher. The follow-up command must
 * use the same manager selected to print the project's bundled instructions.
 */
test('the Skills guide keeps the selected launcher for project inspection', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/docs/skills');
    const local = page.locator('#local-skill');
    const inspect = page.locator('#try-skill');
    await local.getByRole('tab', { name: 'yarn', exact: true }).click();
    await expect(local.getByRole('tabpanel').locator('pre')).toHaveText('yarn iex-ui skill');
    await expect(inspect.getByRole('tabpanel').locator('pre')).toHaveText(
        'yarn iex-ui info --json',
    );
    await page.keyboard.press('ArrowRight');
    await expect(local.getByRole('tabpanel').locator('pre')).toHaveText('bun run iex-ui skill');
    await expect(inspect.getByRole('tabpanel').locator('pre')).toHaveText(
        'bun run iex-ui info --json',
    );
});

/**
 * The public navigation and text index share the same reading order. At phone
 * width both setup methods should show the action at the end of each command.
 */
test('guide groups and setup commands stay readable on a phone', async ({ page, request }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/docs/installation');
    await page.evaluate(() => document.fonts.ready);
    for (const id of ['run-once', 'install-cli']) {
        const panel = page.locator('#' + id).getByRole('tabpanel');
        const code = panel.locator('pre');
        await expect(code).toBeVisible();
        await expect(
            code
                .locator('.code-argument')
                .filter({ hasText: /^--save-base$/ })
                .first(),
        ).toBeVisible();
        expect(
            await code.evaluate((element) => element.scrollWidth - element.clientWidth),
            id,
        ).toBeLessThanOrEqual(1);
    }
    const index = await (await request.get('/llms.txt')).text();
    expect(index.match(/^## .+$/gm)).toEqual([
        '## Getting started',
        '## Guides',
        '## Design',
        '## AI',
        '## Components',
    ]);
});
