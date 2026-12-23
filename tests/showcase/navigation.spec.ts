import { expect, test } from '@playwright/test';

/**
 * Activates the skip link again when its fragment is already in the URL.
 */
test('skipping to main content preserves the open page and its parameters', async ({
    page,
}) => {
    await page.goto('/components?view=catalog');
    const skipLink = page.getByRole('link', { name: 'Skip to content' });
    await expect(page.getByRole('heading', { level: 1, name: 'Components' })).toBeVisible();

    for (let activation = 0; activation < 2; activation++) {
        await skipLink.focus();
        await skipLink.press('Enter');
        await expect(page).toHaveURL(/\/components\?view=catalog#main-content$/);
        await expect(page.getByRole('main')).toBeFocused();
    }
});

/**
 * The first keyboard action exposes the shortcut at the reading edge. A fixed
 * offscreen offset can leave a tall or zoomed link painted over the document.
 */
test('the skip link stays out of the layout until focused and follows RTL', async ({
    page,
    browserName,
}) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/design-showcase');
    await expect(page.getByRole('heading', { name: 'Design showcase', level: 1 })).toBeVisible();
    await page.locator('html').evaluate((element) => {
        element.setAttribute('dir', 'rtl');
        element.style.fontSize = '200%';
    });
    const link = page.getByRole('link', { name: 'Skip to content' });
    await expect(link).toHaveCSS('pointer-events', 'none');
    // macOS WebKit includes links in the native keyboard order with Option+Tab.
    const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press(tab);
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 1 });
    await expect(link).toHaveCSS('pointer-events', 'auto');
    const right = await link.evaluate((element) => element.getBoundingClientRect().right);
    expect(right).toBeCloseTo(320 - 32, 0);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    await expect(link).toHaveCSS('pointer-events', 'none');
});

/**
 * Each link should open its own section when the user visits the example page directly.
 */
for (const entry of [
    { pageName: 'alert', linkName: 'Learn more', fragment: 'alert-examples' },
    { pageName: 'typography', linkName: 'links to sections', fragment: 'typography-details' },
]) {
    test(`a link in the ${entry.pageName} example opens a section on the current page`, async ({
        page,
    }) => {
        const path = `/components/${entry.pageName}?view=detail`;
        await page.goto(path);
        const link = page.getByRole('link', { name: entry.linkName, exact: true });
        await link.click();
        await expect(page).toHaveURL(`${path}#${entry.fragment}`);
        await expect(page.locator(`#${entry.fragment}`)).toBeInViewport();
    });
}

/**
 * Selecting a section from the table of contents must preserve the article’s URL parameters.
 */
test('choosing an article section from the table of contents preserves URL parameters', async ({ page }) => {
    await page.goto('/docs/installation?view=guide');
    const toc = page.getByRole('navigation', { name: 'On This Page' });
    await toc.getByRole('link', { name: 'Requirements' }).click();
    await expect(page).toHaveURL(/\/docs\/installation\?view=guide#requirements$/);
});

/**
 * The top tabs on a component page change only the URL fragment.
 */
test('switching component tabs preserves URL parameters', async ({ page }) => {
    await page.goto('/components/select?view=examples');
    const sections = page.getByRole('navigation', { name: 'Component page sections' });
    for (const [name, fragment] of [
        ['Examples', 'examples'],
        ['API Reference', 'api-reference'],
        ['Preview', 'preview'],
    ] as const) {
        await sections.getByRole('link', { name, exact: true }).click();
        await expect(page).toHaveURL(`/components/select?view=examples#${fragment}`);
        await expect(sections.getByRole('link', { name, exact: true })).toHaveClass(/is-active/);
    }
});

/**
 * When the router reuses a page, load the new component’s source only after its TypeScript view
 * opens, even if the previous source was visible.
 */
test('navigating from an open source view leaves the new component’s code unloaded', async ({ page }) => {
    await page.goto('/components/code-block');
    await page.getByRole('button', { name: 'View Code', exact: true }).click();
    await page.getByRole('button', { name: 'TypeScript', exact: true }).click();
    await expect(page.locator('.component-code-full code')).toContainText(
        'export class CodeBlockPreviewComponent',
    );

    const requests: string[] = [];
    page.on('request', (request) => {
        const { pathname } = new URL(request.url());
        if (pathname.startsWith('/examples/')) {
            requests.push(pathname);
        }
    });
    await page
        .locator('aside.site-sidebar')
        .getByRole('link', { name: 'Clipboard', exact: true })
        .click();
    await expect(page.getByRole('heading', { level: 1, name: 'Clipboard' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View Code', exact: true })).toBeVisible();
    expect(requests).toEqual([]);

    await page.getByRole('button', { name: 'View Code', exact: true }).click();
    await page.getByRole('button', { name: 'TypeScript', exact: true }).click();
    await expect(page.locator('.component-code-full code')).toContainText(
        'export class ClipboardPreviewComponent',
    );
    expect(requests).toHaveLength(1);
});

/**
 * Counts sidebar instances without reading Angular state. The closing dialog keeps its content
 * until the portal is removed and recreates it on the next open.
 */
test('the mobile menu mounts the catalog on demand and retains it through the exit animation', async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(() => {
        /**
         * The browser calls the constructor when it creates the tag, including for projected
         * content that is still detached.
         */
        class SidebarProbe extends HTMLElement {
            constructor() {
                super();
                const root = document.documentElement;
                const count = Number(root.dataset['sidebarsCreated'] ?? 0);
                root.dataset['sidebarsCreated'] = String(count + 1);
            }
        }
        customElements.define('iex-demo-sidebar', SidebarProbe);
    });
    await page.goto('/docs/introduction');
    const root = page.locator('html');
    const trigger = page.getByRole('button', { name: 'Open menu', exact: true });
    await expect(page.getByRole('heading', { level: 1, name: 'Introduction' })).toBeVisible();
    await expect(root).toHaveAttribute('data-sidebars-created', '1');

    for (const openedCount of ['2', '3']) {
        await trigger.focus();
        await trigger.press('Enter');
        const panel = page.locator('#demo-menu-content');
        const navigation = panel.getByRole('navigation', { name: 'Documentation and components' });
        await expect(
            navigation.getByRole('link', { name: 'Clipboard', exact: true }),
        ).toBeVisible();
        await expect(root).toHaveAttribute('data-sidebars-created', openedCount);
        await expect(panel).toHaveAttribute('data-state', 'open');
        await expect(panel.getByRole('button', { name: 'Close menu' })).toBeFocused();
        // Capture the first DOM update after Escape. Store the result on the root so the assertion
        // is independent of animation speed.
        await panel.evaluate((element) => {
            delete document.documentElement.dataset['closingMenuContent'];
            const observer = new MutationObserver(() => {
                if (element.getAttribute('data-state') === 'closed') {
                    document.documentElement.dataset['closingMenuContent'] = String(
                        Boolean(element.querySelector('.mobile-menu-body a')),
                    );
                    observer.disconnect();
                }
            });
            observer.observe(element, { attributes: true, attributeFilter: ['data-state'] });
        });
        await page.keyboard.press('Escape');
        await expect(root).toHaveAttribute('data-closing-menu-content', 'true');
        await expect(panel).toHaveCount(0);
        await expect(trigger).toBeFocused();
    }
});
