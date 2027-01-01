import { expect, type Page } from '@playwright/test';

/**
 * Detects a temporary switch to the home layout even if the lazy route resolves within
 * a single frame. The change would remove the sidebar gutter and displace the article
 * during hydration or a cold client-side visit.
 *
 * @param page A fresh tab in the documentation or showcase project.
 */
export async function expectStableArticleLayout(page: Page): Promise<void> {
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.addInitScript(() => {
        const observer = new MutationObserver((changes) => {
            for (const change of changes) {
                const root = change.target;
                if (!(root instanceof Element) || root.localName !== 'iex-root') {
                    continue;
                }
                const previous = change.oldValue?.split(/\s+/);
                if (previous?.includes('site-home') || root.classList.contains('site-home')) {
                    performance.mark('unexpected-home-layout');
                    observer.disconnect();
                    return;
                }
            }
        });
        observer.observe(document, {
            attributeFilter: ['class'],
            attributeOldValue: true,
            subtree: true,
        });
    });

    await page.goto('/components/dialog?mode=preview#preview');
    const action = page.locator('#preview').getByRole('button', { name: 'Open dialog' });
    await action.click();
    await expect(page.getByRole('dialog', { name: 'Edit profile' })).toBeVisible();
    await expect(page.locator('iex-root')).toHaveClass(/\bsite-docs\b/);
    const flashes = await page.evaluate(
        () => performance.getEntriesByName('unexpected-home-layout').length,
    );
    expect(flashes).toBe(0);
}
