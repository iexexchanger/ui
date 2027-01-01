import { expect, test, type Page } from '@playwright/test';
import { expectStableArticleLayout } from '../browser/initial-layout';

/**
 * A cold client-side navigation must reserve the sidebar before the page chunk loads.
 */
test('a direct component visit reserves the initial sidebar gutter', async ({ page }) => {
    await expectStableArticleLayout(page);
});

/**
 * Compares the caption center with the actual footer center, excluding the fixed documentation
 * sidebar.
 *
 * @param page The page after a viewport resize.
 */
async function expectCenteredFooter(page: Page): Promise<void> {
    const footer = page.getByRole('contentinfo');
    const bounds = await footer.boundingBox();
    const mark = await footer.getByRole('link', { name: 'iEX UI', exact: true }).boundingBox();
    const line = await footer.getByRole('paragraph').boundingBox();
    if (!bounds || !mark || !line) throw new Error('The footer logo or credit is not visible.');
    const center = bounds.x + bounds.width / 2;
    if (await page.evaluate(() => window.innerWidth >= 640)) {
        expect(mark.x + mark.width).toBeLessThan(line.x);
        expect(mark.y + mark.height / 2).toBeCloseTo(line.y + line.height / 2, 0);
        expect((mark.x + line.x + line.width) / 2).toBeCloseTo(center, 0);
    } else {
        expect(mark.y + mark.height).toBeLessThan(line.y);
        expect(mark.x + mark.width / 2).toBeCloseTo(center, 0);
        expect(line.x + line.width / 2).toBeCloseTo(center, 0);
        await expect(footer.getByRole('paragraph')).toHaveCSS('text-align', 'center');
    }
}

/**
 * The footer contains only the logo and an English credit. Guide links belong in the docs menu.
 * The credit must stay readable on narrow screens.
 */
test('the footer shows the logo and an English credit with a developer link', async ({
    page,
}) => {
    await page.goto('/components/alert');
    const footer = page.getByRole('contentinfo');
    await expect(footer).toBeVisible();
    const developer = footer.getByRole('link', { name: 'iEXExchanger', exact: true });
    const logo = footer.getByRole('link', { name: 'iEX UI', exact: true });
    const credit = footer.getByRole('paragraph');
    await expect(developer).toHaveAttribute('href', 'https://iexexchanger.com/');
    await expect(logo).toHaveAttribute('href', '/');
    await expect(credit).toHaveText('Built by iEXExchanger specifically for Angular.');
    await expect(credit).toHaveAttribute('lang', 'en');
    await expect(footer.getByRole('link')).toHaveCount(2);
    await expect(footer.getByRole('navigation')).toHaveCount(0);
    const navigation = page.getByRole('navigation', { name: 'Documentation and components' });
    await expect(navigation.getByRole('link', { name: 'CLI and Registry' })).toHaveAttribute(
        'href',
        '/docs/cli',
    );
    await expect(navigation.getByRole('link', { name: 'UI SDK' })).toHaveAttribute(
        'href',
        '/docs/ui-sdk',
    );
    for (const width of [1440, 1024, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 780 });
        await developer.scrollIntoViewIfNeeded();
        await expect(developer).toBeInViewport({ ratio: 1 });
        await expectCenteredFooter(page);
        expect(await footer.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
            true,
        );
    }
});

/**
 * The selected link and hovered heading highlight the full row. Column padding stays consistent
 * across label lengths. Check both gaps around Components in the Getting started group.
 */
test('the sidebar highlights rows without bold text and preserves list padding', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components');
    const menu = page.getByRole('navigation', { name: 'Documentation and components' });
    const active = menu.getByRole('link', { name: 'Components', exact: true });
    const previous = menu.getByRole('link', { name: 'Installation', exact: true });
    const next = menu.getByRole('link', { name: 'All examples', exact: true });
    const group = menu.getByText('Foundations', { exact: true });
    await expect(active).toHaveAttribute('aria-current', 'page');
    await page.evaluate(() => document.fonts.ready);
    await group.hover();
    const weight = await previous.evaluate((link) => getComputedStyle(link).fontWeight);
    await expect(next).toHaveCSS('font-weight', weight);
    await expect(active).toHaveCSS('font-weight', weight);
    const preceding = await previous.boundingBox();
    const current = await active.boundingBox();
    const following = await next.boundingBox();
    const category = await group.boundingBox();
    const column = await menu.boundingBox();
    if (!preceding || !current || !following || !category || !column) {
        throw new Error('Menu items must be visible on wide screens.');
    }
    expect(current.y - preceding.y - preceding.height).toBeCloseTo(4, 0);
    expect(following.y - current.y - current.height).toBeCloseTo(4, 0);
    for (const row of [preceding, current, following, category]) {
        expect(row.x - column.x).toBeCloseTo(16, 0);
        expect(column.x + column.width - row.x - row.width).toBeCloseTo(16, 0);
    }
});

/**
 * The logo links home and each header link opens a different section. Nested pages must keep their
 * section highlighted.
 */
test('primary navigation highlights sections and the logo returns home', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/components/alert');
    const header = page.getByRole('banner');
    const navigation = header.getByRole('navigation', { name: 'Main navigation' });
    await expect(navigation.getByRole('link')).toHaveText([
        'Docs',
        'Components',
        'Examples',
        'Themes',
    ]);
    await expect(navigation.locator('[aria-current="page"]')).toHaveText('Components');
    await page.goto('/docs/theme-builder?from=docs');
    await expect(navigation.locator('[aria-current="page"]')).toHaveText('Themes');
    const home = header.getByRole('link', { name: 'iEX UI — Home' });
    await home.press('Enter');
    await expect(page).toHaveURL('/');
    await expect(home).toHaveAttribute('aria-current', 'page');
    await expect(navigation.locator('[aria-current]')).toHaveCount(0);
});

/**
 * Check the repository link without visiting an external site. On narrow screens also verify
 * search and theme switching.
 */
test('the header keeps the repository, search, and theme controls available at every width', async ({ page }) => {
    await page.goto('/');
    const header = page.getByRole('banner');
    const repository = header.getByRole('link', { name: /GitHub/ });
    for (const width of [320, 768, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await expect(repository).toBeInViewport({ ratio: 1 });
        await expect(repository).toHaveAttribute('href', 'https://github.com/iexexchanger/ui');
        await expect(header.getByRole('button', { name: 'Toggle theme' })).toBeInViewport({
            ratio: 1,
        });
        const search = header.getByRole('button', {
            name: width < 1024 ? 'Find a component' : 'Search documentation',
        });
        await expect(search).toBeInViewport({ ratio: 1 });
        await expect(search).toHaveAttribute('aria-keyshortcuts', /Control\+k/);
    }
});

/**
 * The full header links to installation on every page. On phones, users reach it from the catalog
 * to leave room for primary actions.
 */
test('Get started opens installation without crowding the mobile header', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    await page.goto('/examples');
    const header = page.getByRole('banner');
    const install = header.getByRole('link', { name: 'Get started', exact: true });
    await expect(install).toBeVisible();
    await install.press('Enter');
    await expect(page).toHaveURL('/docs/installation');
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(install).toBeHidden();
    await header.getByRole('button', { name: 'Open menu' }).click();
    await expect(
        page.getByRole('dialog').getByRole('link', { name: 'Installation' }),
    ).toBeVisible();
});

/**
 * Measure the outer edges of visible content. On wide screens the header row, main content, and
 * footer share one centered container.
 */
test('the header, main content, and footer align from phone to wide desktop', async ({
    page,
}) => {
    await page.goto('/');
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    for (const width of [320, 640, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        const layout = await page.evaluate(async () => {
            // A completed viewport resize can precede the application of the new media
            // queries. Measure the rendered layout after the browser updates both gutters.
            await new Promise<void>((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            );
            await document.fonts.ready;
            const header = document.querySelector('header.site-header');
            const main = document.querySelector('main');
            const footer = document.querySelector('footer.site-footer');
            if (!header || !main || !footer) {
                throw new Error('Main showcase regions not found.');
            }
            return {
                width: document.documentElement.clientWidth,
                mainLeft: main.getBoundingClientRect().left,
                mainRight: main.getBoundingClientRect().right,
                footerLeft:
                    footer.getBoundingClientRect().left +
                    parseFloat(getComputedStyle(footer).paddingLeft),
                height: header.getBoundingClientRect().height,
            };
        });
        const edge = Math.max(0, (layout.width - 1536) / 2) + (width < 640 ? 16 : 24);
        expect(layout.mainLeft).toBeCloseTo(edge, 0);
        expect(layout.width - layout.mainRight).toBeCloseTo(edge, 0);
        expect(layout.footerLeft).toBeCloseTo(edge, 0);
        await expectCenteredFooter(page);
        expect(layout.height).toBe(width < 1024 ? 56 : 64);
    }
});

/**
 * When search opens on a touchscreen, closing the dialog must restore focus to the persistent
 * trigger even if the intermediate menu has unmounted.
 */
test('the mobile menu opens search without a keyboard shortcut', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto('/components');
    const trigger = page.getByRole('button', { name: 'Open menu' });
    await trigger.click();
    const menu = page.getByRole('dialog', { name: 'iEX UI navigation' });
    await expect(menu.getByRole('button', { name: 'Close menu' })).toBeFocused();
    await menu.getByRole('button', { name: 'Search documentation' }).click();
    const search = page.getByRole('combobox', { name: 'Search documentation' });
    await expect(search).toBeFocused();
    await expect(menu).toBeHidden();
    await search.press('Escape');
    await expect(trigger).toBeFocused();
});

/**
 * Primary sections must fit on one row even on compact phones. Each URL appears once in the menu,
 * including guides whose links also appear in desktop navigation.
 */
test('the mobile menu shows primary sections in one row without duplicate URLs', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/components');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('dialog', { name: 'iEX UI navigation' });
    const primary = menu.getByRole('navigation', { name: 'Main navigation' });
    await expect(primary.getByRole('link')).toHaveText([
        'Home',
        'Docs',
        'Components',
        'Examples',
        'Themes',
    ]);
    const positions = await primary.getByRole('link').evaluateAll(async (links) => {
        await document.fonts.ready;
        return links.map((link) => link.getBoundingClientRect().top);
    });
    expect.soft(new Set(positions).size).toBe(1);
    const paths = await menu
        .getByRole('link')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(paths).toContain('/docs/ui-sdk');
    expect(paths).toContain('/docs/installation');
    expect(new Set(paths).size).toBe(paths.length);
});

/**
 * Open the menu as soon as the trigger appears while Angular is loading the initial route. This
 * avoids assumptions about network speed and hashed lazy module filenames.
 */
test('completing initial navigation leaves the mobile menu open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 740 });
    await page.addInitScript(() => {
        const observer = new MutationObserver(() => {
            const trigger = document.querySelector<HTMLButtonElement>(
                'button[aria-label="Open menu"]',
            );
            if (trigger) {
                observer.disconnect();
                trigger.click();
            }
        });
        observer.observe(document, { childList: true, subtree: true });
    });
    await page.goto('/components');
    await expect(page.locator('main h1').first()).toHaveText('Components');
    const menu = page.getByRole('dialog', { name: 'iEX UI navigation' });
    await expect(menu.getByRole('button', { name: 'Close menu' })).toBeFocused();
    await menu.getByRole('link', { name: 'Installation' }).click();
    await expect(page).toHaveURL('/docs/installation');
    await expect(menu).toBeHidden();
});

/**
 * Serves the production files at their requested subdirectory URLs. Rewriting an asset URL
 * during navigation can make WebKit resolve its imports against the server root and load a
 * second copy of Angular alongside the preloaded modules.
 *
 * @param page A page with a custom base path for links and assets.
 */
async function mountInSubdirectory(page: Page): Promise<void> {
    const prefix = '/library/';
    await page.route('**/brand/**', (route) => route.fulfill({ status: 404 }));
    await page.route('**/library/**', async (route) => {
        const request = route.request();
        const file = new URL(request.url());
        file.pathname = file.pathname.slice(prefix.length - 1);
        const response = await route.fetch({ url: file.href });
        if (request.resourceType() !== 'document') {
            await route.fulfill({ response });
            return;
        }
        const body = (await response.text()).replace(
            /<base href="[^"]*"/,
            '<base href="/library/"',
        );
        await route.fulfill({ response, body });
    });
}

/**
 * The logo exists only under the base path. Verify loaded SVG paths so empty boxes in the header
 * and footer cannot pass.
 */
test('logos and the favicon load relative to the showcase base href', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') {
            errors.push(message.text());
        }
    });
    await mountInSubdirectory(page);
    await page.goto('/library/components/alert');
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Alert');
    await expect
        .soft(page.locator('link[rel="icon"]'))
        .toHaveJSProperty('href', new URL('/library/brand/icon.svg', page.url()).href);
    const marks = page.locator('.site-brand svg');
    await expect(marks).toHaveCount(2);
    await expect
        .poll(() =>
            marks.evaluateAll((elements) =>
                elements.every(
                    (element) => element instanceof SVGSVGElement && element.getBBox().width > 0,
                ),
            ),
        )
        .toBe(true);
    expect(errors).toEqual([]);
});

/**
 * Native links have no router to prefix the URL on click or copy. Check the full address,
 * including query parameters and fragment.
 */
test('example links stay within the showcase subdirectory', async ({ page }) => {
    await mountInSubdirectory(page);
    const main = page.getByRole('main');
    for (const [component, label, path] of [
        ['empty', 'Members', 'foundations#avatar-examples'],
        ['hover-card', 'iEX UI', 'foundations#avatar-examples'],
        ['pagination', 'Go to previous page', 'data-display?page=1#pagination-examples'],
        ['tooltip', 'Tooltip documentation', 'components/tooltip'],
        ['breadcrumb', 'Workspace', ''],
    ] as const) {
        await page.goto('/library/components/' + component);
        const link = main.getByRole('link', { name: label, exact: true });
        await expect(link).toBeVisible();
        expect
            .soft(await link.evaluate((node: HTMLAnchorElement) => node.href), component)
            .toBe(new URL('/library/' + path, page.url()).href);
    }
});
