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
        }
        if (path === 'registry') {
            expect(guide).toContain('https://ui.iexexchanger.com/r/{name}.json');
            expect(guide).toContain('initialized Angular workspace');
        }
        expect(full).toContain(guide);
    }
});
