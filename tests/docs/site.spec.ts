import { expect, test } from '@playwright/test';
import { COMPONENT_CATALOG } from '../../apps/app/src/app/component-catalog.generated';
import { openBeforeHydration } from './hydration';

test.describe('Документация без клиентского JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('HTML главной и руководства содержит заголовки и рабочие ссылки', async ({ page }) => {
        await page.goto('/');
        expect(await page.locator('h1').innerText({ timeout: 3000 })).toContain(
            'Angular components',
        );
        await page.getByRole('link', { name: 'Get started', exact: true }).first().click();
        await expect(page.locator('h1')).toHaveText('Installation');
    });
    test('Прямой переход на Button возвращает пример и API', async ({ request }) => {
        const response = await request.get('/components/button');
        expect(response.status()).toBe(200);
        const html = await response.text();
        expect(html).toMatch(/<h1[^>]*>\s*Button\s*<\/h1>/);
        expect(html).toContain('API Reference');
        expect(html).toContain('focusableWhenDisabled');
        expect(html).toContain('https://ui.iexexchanger.com/components/button');
    });
    test('each server-rendered guide includes its complete API and valid inline style headers', async ({
        request,
    }) => {
        for (const item of COMPONENT_CATALOG) {
            const response = await request.get('/components/' + item.name);
            expect(response.status(), item.name).toBe(200);
            const html = await response.text();
            expect(html, item.name).toContain('API Reference');
            // An inline style inherits the document encoding. A Sass @charset declaration
            // causes the HTML exporter to discard rules from the component stylesheet.
            expect(/<style\b[^>]*>\s*@charset\b/i.test(html), item.name).toBe(false);
            // Image Cropper documents error text as an input. Check the loading notice
            // and count every API part, including those without inputs.
            expect(html, item.name).not.toContain('class="doc-notice"');
            expect(html.match(/class="doc-component-part"/g)?.length, item.name).toBe(item.parts);
        }
    });
    test('returns 404 for retired reference URLs and redirects the documentation root', async ({
        request,
    }) => {
        for (const path of ['/docs/unknown', '/components/unknown', '/missing']) {
            expect((await request.get(path)).status(), path).toBe(404);
        }
        const retired = await request.get('/reference/button', { maxRedirects: 0 });
        expect(retired.status()).toBe(404);
        const redirect = await request.get('/docs', { maxRedirects: 0 });
        expect([301, 308]).toContain(redirect.status());
        expect(redirect.headers()['location']).toMatch(/\/docs\/introduction$/);
    });
});

test('Гидратация сохраняет заголовок, открывает код и не запрашивает справку повторно', async ({
    page,
}) => {
    const errors: string[] = [];
    const requests: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error' || /NG05\d+/.test(message.text()))
            errors.push(message.text());
    });
    page.on('request', (request) => {
        if (new URL(request.url()).pathname.startsWith('/reference/')) requests.push(request.url());
    });
    const resume = await openBeforeHydration(page, '/components/button');
    const heading = await page.locator('h1').elementHandle();
    resume();
    await expect(page.locator('#component-demo button').first()).toBeVisible();
    await page.getByRole('button', { name: 'View Code', exact: true }).click();
    await expect(page.locator('#component-source')).toBeVisible();
    expect(await heading?.evaluate((node) => node.isConnected)).toBe(true);
    expect(requests).toEqual([]);
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(errors).toEqual([]);
});

/**
 * Every component exposed to search must also have a matching command in the
 * assistant export. An end-of-command delimiter distinguishes Panel from Panel Group.
 */
test('the sitemap and Markdown include installation commands for every component', async ({ request }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    const index = await (await request.get('/llms.txt')).text();
    for (const item of COMPONENT_CATALOG) {
        expect(xml).toContain('https://ui.iexexchanger.com/components/' + item.name + '</loc>');
        expect(index).toContain('/components/' + item.name + '.md');
    }
    expect(await (await request.get('/robots.txt')).text()).toContain(
        'Sitemap: https://ui.iexexchanger.com/sitemap.xml',
    );
    expect(await (await request.get('/components/button.md')).text()).toContain('## API');
    const reference = await (await request.get('/llms-full.txt')).text();
    expect(reference).toContain('UiButtonComponent');
    for (const item of COMPONENT_CATALOG) {
        for (const launcher of ['npx', 'pnpm dlx', 'yarn dlx', 'bunx --bun']) {
            const command = launcher + ' @iexexchanger/ui-cli@latest add ' + item.name + '`';
            expect(reference.includes(command), command).toBe(true);
        }
    }
    const json = await (await request.get('/components.json')).json();
    expect(json).toHaveLength(COMPONENT_CATALOG.length);
    const page = await request.get('/docs/cli');
    const html = await page.text();
    expect(html).toContain('property="og:image"');
    expect(html).toContain('application/ld+json');
});

test('Боковая навигация доступна для чтения руководства без JavaScript', async ({ request }) => {
    const response = await request.get('/docs/installation');
    const html = await response.text();
    expect(html).toContain('aria-label="Documentation and components"');
    expect(html).toContain('href="/components/combobox"');
});

test('Подготовленные страницы сохраняют свой канонический адрес при запросе с параметрами', async ({
    request,
}) => {
    const paths = ['/components/button', '/docs/installation', '/components/combobox', '/docs/cli'];
    const results = await Promise.all(paths.map((path) => request.get(path + '?from=qa')));
    for (const [index, response] of results.entries()) {
        const html = await response.text();
        expect(response.status()).toBe(200);
        expect(html).toContain('href="https://ui.iexexchanger.com' + paths[index] + '"');
        expect(html).not.toContain('content="https://ui.iexexchanger.com' + paths[index] + '?');
    }
});

test('Одновременные запросы SSR изолируют текст поиска и результаты журнала', async ({
    request,
}) => {
    const [published, empty] = await Promise.all([
        request.get('/docs/changelog?status=published'),
        request.get('/docs/changelog?q=site-qa-no-results'),
    ]);
    expect(published.status()).toBe(200);
    expect(empty.status()).toBe(200);
    const [feed, search] = await Promise.all([published.text(), empty.text()]);
    expect(feed).toContain('id="charts-series-and-polar"');
    expect(feed).not.toContain('site-qa-no-results');
    expect(search).toContain('value="site-qa-no-results"');
    expect(search).toContain('No matching changes');
    expect(search).not.toContain('id="charts-series-and-polar"');
});

test('Журнал открывает API по ссылке из фильтра новых записей', async ({ page }) => {
    await page.goto('/docs/changelog');
    await page.getByLabel('Filter by status').selectOption('unreleased');
    await expect(page).toHaveURL(/status=unreleased/);
    await page.getByRole('link', { name: 'Button API', exact: true }).click();
    await expect(page).toHaveURL(/components\/button#api-reference$/);
    await expect(page.locator('#api-reference h2')).toBeInViewport();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
        'href',
        'https://ui.iexexchanger.com/components/button',
    );
});

test('Фильтр, выбранный до загрузки Angular, сохраняется после гидратации', async ({ page }) => {
    const startClient = await openBeforeHydration(page, '/docs/changelog');
    const status = page.getByLabel('Filter by status');
    await status.selectOption('unreleased');
    startClient();
    await expect(page).toHaveURL(/status=unreleased/);
    await expect(status).toHaveValue('unreleased');
});

test('Сброс фильтров очищает адрес и все три нативных списка', async ({ page }) => {
    await page.goto('/docs/changelog');
    const type = page.getByLabel('Filter by type');
    const component = page.getByLabel('Filter by component');
    const status = page.getByLabel('Filter by status');
    await type.selectOption('feature');
    await expect(page).toHaveURL(/type=feature/);
    await component.selectOption('chart');
    await expect(page).toHaveURL(/component=chart/);
    await status.selectOption('unreleased');
    await expect(page).toHaveURL(/status=unreleased/);
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await expect(page).toHaveURL(/\/docs\/changelog$/);
    await expect(type).toHaveValue('');
    await expect(component).toHaveValue('');
    await expect(status).toHaveValue('');
});

test('Текст, введённый в поиск журнала до загрузки Angular, остаётся в поле и в адресе', async ({
    page,
}) => {
    const release = await openBeforeHydration(page, '/docs/changelog');
    const search = page.getByRole('searchbox', { name: 'Search changelog' });
    await search.fill('keyboard');
    release();
    await expect(page).toHaveURL(/q=keyboard/);
    await expect(search).toHaveValue('keyboard');
});

/**
 * The catalog must filter on the last text entered before Angular starts, without moving
 * focus or requiring another keystroke. Clearing the same field restores the full index.
 */
test('preserves a component search entered before hydration', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/components');
    const catalog = page.locator('iex-catalog-page');
    const search = catalog.getByRole('searchbox', { name: 'Filter components' });
    try {
        await search.fill('button[uiButton]');
    } finally {
        resume();
    }
    await expect(catalog.locator('.catalog-link').first()).toHaveText('Button');
    await expect(search).toHaveValue('button[uiButton]');
    await expect(search).toBeFocused();
    await search.clear();
    await expect(catalog.locator('#all-components')).toBeVisible();
});

/**
 * The filters and form use Angular Forms. Check the applied values as well as the text
 * visible in the fields, then exercise a programmatic reset after hydration.
 */
test('keeps early filters and profile edits in the design showcase', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/design-showcase');
    const search = page.getByRole('searchbox', { name: 'Find a record' });
    const reference = page.getByRole('textbox', { name: 'Reference', exact: true });
    const name = page.getByRole('textbox', { name: 'Display name' });
    const company = page.getByRole('textbox', { name: 'Company name' });
    try {
        await expect(name).toHaveValue('Taylor Morgan');
        await search.fill('Blocked');
        await reference.fill('1044');
        await company.fill('Example Studio');
        await name.fill('Alex Lee');
    } finally {
        resume();
    }
    const records = page.getByRole('list', { name: 'Matching records' });
    await expect(records.getByRole('listitem')).toHaveCount(1);
    await expect(records).toContainText('INV-1044');
    await expect(search).toHaveValue('Blocked');
    await expect(reference).toHaveValue('1044');
    await expect(company).toHaveValue('Example Studio');
    await expect(name).toHaveValue('Alex Lee');
    await expect(name).toBeFocused();
    const form = page.getByRole('form', { name: 'Customer details' });
    await form.getByRole('button', { name: 'Save changes' }).click();
    await expect(form.getByRole('status')).toContainText('Alex Lee');
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(reference).toHaveValue('');
    await expect(records.getByRole('listitem')).toHaveCount(4);
});

/**
 * Early edits must update the exported theme. The editor must still accept an external
 * change when the user switches palettes after editing a field.
 */
test('keeps early theme edits and pasted source when the builder starts', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/docs/theme-builder');
    const preview = page.getByRole('region', { name: 'Live preview' });
    const name = preview.getByLabel('Display name');
    const color = page.getByLabel('Primary hex', { exact: true });
    const height = page.getByRole('slider', { name: 'Input height' });
    const paste = page.getByRole('textbox', { name: 'Paste theme' });
    const source = page.getByRole('textbox', { name: 'Theme source' });
    try {
        await name.fill('Jamie');
        await color.fill('#112233');
        await height.fill('3.125');
        await paste.fill('/* Draft */\n:root { --primary: #abcdef; }');
    } finally {
        resume();
    }
    await expect(source).toHaveValue(/--primary: #112233;/);
    await expect(source).toHaveValue(/--input-control-height: 3.125rem;/);
    await expect(name).toHaveValue('Jamie');
    await expect(paste).toHaveValue('/* Draft */\n:root { --primary: #abcdef; }');
    await expect(paste).toBeFocused();
    await expect(page.getByRole('button', { name: 'Apply import' })).toBeEnabled();
    await page.getByRole('button', { name: 'Dark palette', exact: true }).click();
    await expect(color).not.toHaveValue('#112233');
    await page.getByRole('button', { name: 'Light palette', exact: true }).click();
    await expect(color).toHaveValue('#112233');
});

/**
 * Submit both drafts after hydration to verify that the samples received the input
 * events and still clear their controls on a successful action.
 */
test('keeps early chat and note drafts in Create', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/create');
    const chat = page.locator('iex-sample-chat');
    const notes = page.locator('iex-sample-notes');
    const message = chat.getByRole('textbox', { name: 'Chat message' });
    const note = notes.getByRole('textbox', { name: 'Quick note' });
    try {
        await message.fill('Review the theme');
        await note.fill('Check spacing\nCheck contrast');
    } finally {
        resume();
    }
    const save = notes.getByRole('button', { name: 'Save note' });
    await expect(save).toBeEnabled();
    await expect(note).toBeFocused();
    await expect(note).toHaveValue('Check spacing\nCheck contrast');
    await save.click();
    await expect(notes.getByRole('listitem')).toContainText('Check spacing Check contrast');
    await chat.getByRole('button', { name: 'Send message' }).click();
    await expect(chat.getByRole('log')).toContainText('Review the theme');
    await expect(message).toHaveValue('');
});

test('the server renders navigation and replays the first preview toggle exactly once', async ({
    page,
}) => {
    const resume = await openBeforeHydration(page, '/components/button');
    const sidebar = page.getByRole('navigation', { name: 'Documentation and components' });
    const initial = sidebar.getByRole('link', { name: 'Button', exact: true });
    const original = await initial.elementHandle();
    const compact = page.getByRole('button', { name: 'Compact preview' });
    try {
        await expect(initial).toBeVisible();
        await expect(compact).toHaveAttribute('aria-pressed', 'false');
        await compact.click();
    } finally {
        resume();
    }
    await expect(compact).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#component-demo button').first()).toBeVisible();
    expect(await original?.evaluate((node) => node.isConnected)).toBe(true);
    await compact.click();
    await expect(compact).toHaveAttribute('aria-pressed', 'false');
});

/**
 * Keep a query typed into the server-rendered search box while Angular attaches event handlers.
 */
test('preserves a provider search entered before hydration', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/docs/providers#reference');
    const search = page.getByRole('searchbox', { name: 'Find a provider' });
    try {
        await search.fill('cascadeDrawer');
    } finally {
        resume();
    }
    await expect(page.locator('#reference h3')).toHaveText(['provideUiAdaptiveControls']);
    await expect(search).toHaveValue('cascadeDrawer');
});

/**
 * The server starts on Desktop. Replay an early Mobile click and check that the replacement
 * Select uses the displayed policy even when the viewport is wide enough for a popover.
 */
test('applies a provider profile chosen before hydration to the next Select', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const resume = await openBeforeHydration(page, '/docs/providers#profiles');
    const preview = page.locator('#profiles');
    const mobile = preview.getByRole('button', { name: 'Mobile', exact: true });
    try {
        await expect(mobile).toHaveAttribute('aria-pressed', 'false');
        await mobile.click();
    } finally {
        resume();
    }
    await expect(mobile).toHaveAttribute('aria-pressed', 'true');
    await expect(preview.locator('pre:visible')).toContainText("select: 'drawer'");
    const trigger = preview.getByRole('combobox', { name: 'Time zone' });
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('option', { name: 'London' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toContainText('London');
    await expect(trigger).toBeFocused();
});

/**
 * A browser with manual history restoration may start at the top on reload. The incoming
 * fragment still identifies the requested entry after Angular attaches to the server HTML.
 */
test('restores a changelog permalink on reload at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 690 });
    await page.goto('/docs/changelog?from=docs');
    const note = page.locator('#carousel-layout');
    await note.getByRole('link', { name: /^Link to / }).press('Enter');
    await expect(note).toBeFocused();
    await page.reload();
    await expect(page).toHaveURL(/from=docs#carousel-layout$/);
    await expect(note.getByRole('heading', { level: 2 })).toBeInViewport();
});

/**
 * Crawlers and assistants consume the same setup steps as the server-rendered guide.
 * Keep executable commands independent of scripts defined in the source repository.
 */
test('the server and exported guides show the published CLI setup', async ({ page, request }) => {
    for (const path of ['/docs/installation', '/docs/installation.md', '/llms-full.txt']) {
        const response = await request.get(path);
        expect(response.status(), path).toBe(200);
        const source = await response.text();
        const body = path === '/docs/installation'
            ? await page.evaluate((html) => {
                  const dom = new DOMParser().parseFromString(html, 'text/html');
                  return dom.querySelector('.docs-article')?.textContent;
              }, source)
            : source;
        expect(body, path).toContain('npx @iexexchanger/ui-cli@latest add alert');
        expect(body, path).toContain('pnpm add -D @iexexchanger/ui-cli');
        expect(body, path).not.toMatch(/@iexexchanger\/ui-(?:cli|schema)@\d|iex-ui\.tgz/);
        expect(body, path).toContain('pnpm exec iex-ui add button dialog select --save-base');
    }
    const guide = await (await request.get('/docs/cli.md')).text();
    expect(guide).toContain('pnpm exec iex-ui registry health @iex-ui');
    expect(guide).not.toContain('pnpm run cli');
});


/**
 * Compare the visible frames instead of the wrappers. Touching borders make separate
 * commands look like one control, especially when their toolbars wrap on phones.
 */
test('installation examples have separate frames and stay inside the article', async ({page}) => {
    for (const width of [320, 768, 1280]) {
        await page.setViewportSize({ width, height: 840 });
        await page.goto('/docs/installation');
        await page.evaluate(() => document.fonts.ready);
        for (const [id, count] of [['adaptive-controls', 3], ['mobile-host', 2], ['plugins', 2]] as const) {
            const frames = page.locator('#' + id + ' .code-block');
            await expect(frames).toHaveCount(count);
            const boxes = await frames.evaluateAll((elements) =>
                elements.map((element) => {
                    const {left, right, top, bottom} = element.getBoundingClientRect();
                    return {left, right, top, bottom};
                }),
            );
            for (const [index, box] of boxes.entries()) {
                expect(box.left).toBeGreaterThanOrEqual(0);
                expect(box.right).toBeLessThanOrEqual(width);
                const previous = boxes[index - 1];
                if (previous) {
                    expect(box.top - previous.bottom, id).toBeGreaterThanOrEqual(12);
                }
            }
        }
    }
});
