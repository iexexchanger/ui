import type { Page } from '@playwright/test';

/**
 * Exposes the server-rendered page while holding the browser entry module. Tests can
 * inspect the original layout or perform early interactions without relying on a timer.
 *
 * @param page Fresh documentation tab with JavaScript enabled.
 * @param url Direct route to load, including any query or fragment.
 * @returns A callback that releases the module and allows hydration to begin.
 */
export async function openBeforeHydration(page: Page, url: string): Promise<() => void> {
    /**
     * The promise executor replaces this placeholder synchronously, before the page
     * can request its entry module. Releasing again during test cleanup is safe
     * because the promise settles only once.
     */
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
