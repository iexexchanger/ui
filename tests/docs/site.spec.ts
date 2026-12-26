import { expect, test, type Page } from '@playwright/test';
import { COMPONENT_CATALOG } from '../../apps/app/src/app/component-catalog.generated';

/**
 * Получает настоящий серверный HTML и удерживает клиентский код до действия пользователя.
 * @param page Вкладка текущего теста.
 * @param url Путь к странице, которая должна поддерживать ранние события.
 * @returns Функцию продолжения загрузки без таймеров и искусственных задержек.
 */
async function openBeforeHydration(page: Page, url: string): Promise<() => void> {
    let release: () => void = () => {};
    const ready = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route('**/main-*.js', async (route) => {
        await ready;
        await route.continue();
    });
    await page.goto(url, { waitUntil: 'commit' });
    return release;
}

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
    test('Все компоненты доступны с описанием API до загрузки клиента', async ({ request }) => {
        for (const item of COMPONENT_CATALOG) {
            const response = await request.get('/components/' + item.name);
            expect(response.status(), item.name).toBe(200);
            const html = await response.text();
            expect(html, item.name).toContain('API Reference');
            // У Image Cropper текст ошибки является документированным значением input.
            // Проверяем состояние загрузчика и полноту таблиц, включая части без входов.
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

test('Карта сайта, поисковые файлы и Markdown отражают текущий каталог', async ({ request }) => {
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
    expect(await (await request.get('/llms-full.txt')).text()).toContain('UiButtonComponent');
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
